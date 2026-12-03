/**
 * index.js
 *
 * Production Node.js Server & Autonomous Operations Host for GLOBAL-ARCADE (Phase 4C Extension).
 *
 * Responsibilities:
 * 1. Hosts the permanent autonomous background engine (continuous discovery, qualification, repair, publishing).
 * 2. Serves protected administrative APIs, health checks, and job monitor endpoints.
 * 3. Serves the production SPA frontend (dist/index.html) and static assets with caching headers.
 * 4. Serves production HTML5 game sandboxes (/games/<slug>/index.html) with security isolation headers.
 * 5. Handles graceful shutdown signals (SIGINT, SIGTERM) with zero state or job loss.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ContinuousEngine } from './engine/continuous-engine.js';
import { AuthManager } from './auth.js';
import { ApiRouter } from './api-router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.atlas': 'text/plain; charset=utf-8',
  '.fnt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function escapeXml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe).replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
    }
  });
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe).replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&#39;';
      case '"': return '&quot;';
    }
  });
}

function injectCanonical(html, canonicalUrl) {
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
  if (/<\s*link[^>]*rel=["']canonical["'][^>]*>/i.test(html)) {
    return html.replace(/<\s*link[^>]*rel=["']canonical["'][^>]*>/i, canonicalTag);
  }
  if (html.includes('</head>')) {
    return html.replace('</head>', `    ${canonicalTag}\n  </head>`);
  }
  return html;
}

function stripAdSenseHeadTags(html) {
  return html
    .replace(/\s*<meta\s+name=["']google-adsense-account["'][^>]*\/?>/gi, '')
    .replace(/\s*<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*>[\s\S]*?<\/script>/gi, '');
}

/**
 * Supported multilingual SEO routes (English at root /, others under /<lang>/...).
 */
const SSR_SUPPORTED_LANGS = ['en', 'ar', 'es', 'pt', 'fr', 'de', 'tr', 'id', 'ru', 'it', 'pl'];
const SSR_LANG_PREFIXES = new Set(['ar', 'es', 'pt', 'fr', 'de', 'tr', 'id', 'ru', 'it', 'pl']);
const SSR_LANG_LABELS = [
  ['en', 'English'],
  ['ar', 'العربية'],
  ['es', 'Español'],
  ['pt', 'Português'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['tr', 'Türkçe'],
  ['id', 'Bahasa Indonesia'],
  ['ru', 'Русский'],
  ['it', 'Italiano'],
  ['pl', 'Polski'],
];
const SSR_OG_LOCALES = {
  en: 'en_US',
  ar: 'ar_AR',
  es: 'es_ES',
  pt: 'pt_BR',
  fr: 'fr_FR',
  de: 'de_DE',
  tr: 'tr_TR',
  id: 'id_ID',
  ru: 'ru_RU',
  it: 'it_IT',
  pl: 'pl_PL',
};

function parseSsrLangPath(pathname) {
  const clean = pathname || '/';
  const match = clean.match(/^\/([a-z]{2})(\/|$)(.*)$/i);
  if (match && SSR_LANG_PREFIXES.has(match[1].toLowerCase())) {
    const ssrLang = match[1].toLowerCase();
    const rest = match[3] ? `/${match[3]}` : '/';
    return { ssrLang, baseRoute: rest || '/' };
  }
  return { ssrLang: 'en', baseRoute: clean === '' ? '/' : clean };
}

function buildLocalizedUrl(baseRoute, lang) {
  const cleanBase = !baseRoute || baseRoute === '/' ? '/' : (baseRoute.startsWith('/') ? baseRoute : `/${baseRoute}`);
  if (!lang || lang === 'en') {
    return `https://kyraxo.com${cleanBase}`;
  }
  return cleanBase === '/' ? `https://kyraxo.com/${lang}` : `https://kyraxo.com/${lang}${cleanBase}`;
}

function buildLocalizedRelPath(baseRoute, lang) {
  const cleanBase = !baseRoute || baseRoute === '/' ? '/' : (baseRoute.startsWith('/') ? baseRoute : `/${baseRoute}`);
  if (!lang || lang === 'en') return cleanBase;
  return cleanBase === '/' ? `/${lang}` : `/${lang}${cleanBase}`;
}

function getCatSeoField(catSeoEntry, fieldPrefix, lang) {
  if (!catSeoEntry) return '';
  const suffix = lang && lang.length >= 2 ? lang[0].toUpperCase() + lang[1].toLowerCase() : 'En';
  return catSeoEntry[`${fieldPrefix}${suffix}`] || catSeoEntry[`${fieldPrefix}En`] || '';
}

function buildSsrFooterHtml(currentBaseRoute = '/') {
  const langBar = SSR_LANG_LABELS.map(([code, label]) =>
    `<a href="${escapeHtml(buildLocalizedRelPath(currentBaseRoute, code))}" hreflang="${code}" style="color:#94a3b8;margin:4px 6px;text-decoration:none;font-size:12px;">${escapeHtml(label)}</a>`
  ).join(' ');
  return `
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
      <p style="margin-top:8px;">
        <a href="/categories" style="color:#94a3b8;margin:0 8px;">Categories</a> • 
        <a href="/trending" style="color:#94a3b8;margin:0 8px;">Trending</a> • 
        <a href="/popular" style="color:#94a3b8;margin:0 8px;">Popular</a> • 
        <a href="/guides" style="color:#94a3b8;margin:0 8px;">Gaming Guides</a> • 
        <a href="/about" style="color:#94a3b8;margin:0 8px;">About</a> • 
        <a href="/privacy" style="color:#94a3b8;margin:0 8px;">Privacy Policy</a> • 
        <a href="/terms" style="color:#94a3b8;margin:0 8px;">Terms of Service</a> • 
        <a href="/cookies" style="color:#94a3b8;margin:0 8px;">Cookie Policy</a> • 
        <a href="/contact" style="color:#94a3b8;margin:0 8px;">Contact</a>
      </p>
      <p style="margin-top:12px;line-height:1.9;">${langBar}</p>
    </footer>`;
}

/**
 * Injects distinct bidirectional hreflang alternate links + x-default for a base route across all 11 languages.
 */
function injectHreflang(html, baseRouteOrFullUrl) {
  let cleanBase = baseRouteOrFullUrl || '/';
  if (cleanBase.startsWith('http://') || cleanBase.startsWith('https://')) {
    try {
      cleanBase = parseSsrLangPath(new URL(cleanBase).pathname).baseRoute;
    } catch {
      cleanBase = '/';
    }
  } else {
    cleanBase = parseSsrLangPath(cleanBase).baseRoute;
  }

  const tags = SSR_SUPPORTED_LANGS.map(lang =>
    `    <link rel="alternate" hreflang="${lang}" href="${escapeHtml(buildLocalizedUrl(cleanBase, lang))}" />`
  ).join('\n');
  const xDefault = `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(buildLocalizedUrl(cleanBase, 'en'))}" />`;
  const hreflangBlock = `${tags}\n${xDefault}`;
  let out = html.replace(/\s*<link\s+rel=["']alternate["']\s+hreflang=["'][^"']*["'][^>]*\/?>/gi, '');
  if (out.includes('</head>')) {
    return out.replace('</head>', `${hreflangBlock}\n  </head>`);
  }
  return out;
}

/**
 * Updates <html lang="..." dir="...">, head metadata, keywords, Open Graph, Twitter cards, canonical, and hreflang for SSR responses.
 */
function applyHeadMeta(html, { title, description, keywords, canonicalUrl, baseRoute, lang, ogType, imageUrl, imageAlt, siteName }) {
  let out = html;
  const activeLang = lang || 'en';
  const dir = activeLang === 'ar' ? 'rtl' : 'ltr';
  out = out.replace(/<html\s+lang=["'][^"']*["']\s+dir=["'][^"']*["']/i, `<html lang="${escapeHtml(activeLang)}" dir="${dir}"`);

  if (title) {
    const safeTitle = escapeHtml(title);
    out = out.replace(/<title>.*?<\/title>/i, `<title>${safeTitle}</title>`);
    out = out.replace(/<meta name="title" content=".*?" \/>/i, `<meta name="title" content="${safeTitle}" />`);
    out = out.replace(/<meta property="og:title" content=".*?" \/>/i, `<meta property="og:title" content="${safeTitle}" />`);
    out = out.replace(/<meta property="twitter:title" content=".*?" \/>/i, `<meta property="twitter:title" content="${safeTitle}" />`);
  }
  if (description) {
    const safeDesc = escapeHtml(description);
    out = out.replace(/<meta name="description" content=".*?" \/>/i, `<meta name="description" content="${safeDesc}" />`);
    out = out.replace(/<meta property="og:description" content=".*?" \/>/i, `<meta property="og:description" content="${safeDesc}" />`);
    out = out.replace(/<meta property="twitter:description" content=".*?" \/>/i, `<meta property="twitter:description" content="${safeDesc}" />`);
  }
  if (keywords) {
    const kwTag = `<meta name="keywords" content="${escapeHtml(keywords)}" />`;
    if (/<meta name="keywords" content=".*?" \/>/i.test(out)) {
      out = out.replace(/<meta name="keywords" content=".*?" \/>/i, kwTag);
    } else if (out.includes('</head>')) {
      out = out.replace('</head>', `    ${kwTag}\n  </head>`);
    }
  }
  if (ogType) {
    out = out.replace(/<meta property="og:type" content=".*?" \/>/i, `<meta property="og:type" content="${escapeHtml(ogType)}" />`);
  }
  const ogLocale = SSR_OG_LOCALES[activeLang] || 'en_US';
  if (/<meta property="og:locale"[^>]*>/i.test(out)) {
    out = out.replace(/<meta property="og:locale"[^>]*>/i, `<meta property="og:locale" content="${ogLocale}" />`);
  } else if (out.includes('</head>')) {
    out = out.replace('</head>', `    <meta property="og:locale" content="${ogLocale}" />\n  </head>`);
  }
  if (canonicalUrl) {
    out = out.replace(/<meta property="og:url" content=".*?" \/>/i, `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
    out = injectCanonical(out, canonicalUrl);
    if (baseRoute !== false) {
      out = injectHreflang(out, baseRoute || canonicalUrl);
    }
  }
  if (imageUrl) {
    let ogImgReplacement = `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`;
    if (imageAlt) ogImgReplacement += `\n    <meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />`;
    if (siteName) ogImgReplacement += `\n    <meta property="og:site_name" content="${escapeHtml(siteName)}" />`;
    out = out.replace(/<meta property="og:image" content=".*?" \/>/i, ogImgReplacement);
    out = out.replace(/<meta property="twitter:image" content=".*?" \/>/i, `<meta property="twitter:image" content="${escapeHtml(imageUrl)}" />`);
  }
  return out;
}

/**
 * Selects a rotating window of neighboring games in the same category (or catalog fallback)
 * so every game page links to distinct peers and forms a fully connected crawl graph.
 */
function selectRotatingRelatedGames(game, gamesCatalog, category, count = 12) {
  const list = Array.isArray(gamesCatalog) ? gamesCatalog : [];
  const sameCat = list.filter(g => g && (g.category || '').toLowerCase() === category);
  const pool = sameCat.length > 1 ? sameCat : list;
  const idx = pool.findIndex(g => g && g.slug === game.slug);
  const start = idx >= 0 ? idx : 0;
  const picked = [];
  const seen = new Set([game.slug]);

  for (let offset = 1; offset <= pool.length && picked.length < count; offset++) {
    const candidate = pool[(start + offset) % pool.length];
    if (candidate && candidate.slug && !seen.has(candidate.slug)) {
      seen.add(candidate.slug);
      picked.push(candidate);
    }
  }
  if (picked.length < count && pool !== list) {
    const globalIdx = Math.max(0, list.findIndex(g => g && g.slug === game.slug));
    for (let offset = 1; offset <= list.length && picked.length < count; offset++) {
      const candidate = list[(globalIdx + offset) % list.length];
      if (candidate && candidate.slug && !seen.has(candidate.slug)) {
        seen.add(candidate.slug);
        picked.push(candidate);
      }
    }
  }
  return picked;
}

function findMatchingGuide(category, guidesList = []) {
  if (!Array.isArray(guidesList) || guidesList.length === 0) return null;
  const cat = (category || '').toLowerCase();
  return guidesList.find(g => g && (g.category || '').toLowerCase() === cat) || guidesList[0];
}

const GENERIC_SEO_TAGS = new Set([
  'no download', 'unblocked', 'html5 game', 'free online', 'instant play',
  'browser game', 'classic web arcade games', 'online game', 'free games',
  'play online', 'html5', 'webgl'
]);

function getSsrGenreEditorial(category, title, catLabel, isAr) {
  const profiles = {
    racing: {
      overviewEn: `${title} brings responsive browser-based driving mechanics to both desktop keyboards and mobile touchscreens. Because HTML5 racers rely on momentum and clean cornering lines, smooth steering adjustments outperform abrupt turns when weaving through traffic or holding speed through tight hairpins.`,
      overviewAr: `تقدّم لعبة ${title} تجربة قيادة سريعة ومباشرة في المتصفح على الحاسوب والهاتف. يمنحك التوجيه المتدرج تحكماً أفضل بكثير من الالتفاف المفاجئ في المنعطفات.`,
      tipsEn: [
        'Use quick rhythmic steering taps on keyboard racers to hold smooth curves without losing top speed.',
        'Enter turns from the outside edge and clip the inside apex to carry higher exit velocity.',
        'Keep your eyes focused ahead of your bumper to spot braking traffic and lane merges early.'
      ],
      tipsAr: [
        'اضغط أزرار التوجيه بشكل متقطع وإيقاعي للحفاظ على استقرار السيارة.',
        'ادخل المنعطف من الجهة الخارجية ثم اقترب من الحافة الداخلية للحفاظ على السرعة.',
        'راقب حركة المرور في الثلث العلوي لتجنب التصادم المفاجئ.'
      ],
      controlsDesktop: 'Arrow Keys / WASD Steer & Brake • Space Nitro / Handbrake',
      controlsMobile: 'Left / Right Tap Zones or Swipe Steering'
    },
    puzzle: {
      overviewEn: `${title} challenges spatial awareness, pattern recognition, and forward planning right inside your browser. Unlike twitch arcade games, logic and placement puzzles reward taking an extra second to scan upcoming moves or chain reactions before committing.`,
      overviewAr: `تختبر لعبة ${title} مهارات التركيز والتفكير المكاني والتخطيط المسبق مباشرة عبر المتصفح.`,
      tipsEn: [
        'Scan all upcoming pieces or colors before placing an easy move so you do not block large spaces.',
        'Keep the center of the board open rather than creating isolated single-tile gaps.',
        'Look for chain-reaction combos that clear multiple rows or clusters in one turn.'
      ],
      tipsAr: [
        'راجع جميع القطع المتاحة قبل وضع أي قطعة صغيرة حتى لا تغلق المساحات الواسعة.',
        'حافظ على وسط اللوحة مفتوحاً قدر الإمكان وتجنب الخانات المعزولة.',
        'ابحث عن الحركات المتسلسلة لتصفية عدة صفوف دفعة واحدة.'
      ],
      controlsDesktop: 'Mouse Click / Drag to Place or Rotate • Arrow Keys where supported',
      controlsMobile: 'Tap & Drag Tiles or Pieces Directly on Screen'
    },
    kids: {
      overviewEn: `${title} offers family-friendly, sandboxed browser play designed for intuitive controls and creative engagement without installers or external chat rooms, helping younger players explore art, coordination, and gentle problem-solving safely.`,
      overviewAr: `توفر لعبة ${title} تجربة لعب آمنة ومناسبة للعائلة والأطفال داخل المتصفح بدون تثبيت أو دردشة خارجية.`,
      tipsEn: [
        'Use Fullscreen mode on tablets or phones so younger players have larger tap targets.',
        'Try level-based or creative modes for calm, structured play sessions.',
        'Save favorite family titles using the bookmark button for quick access later.'
      ],
      tipsAr: [
        'فعّل وضع ملء الشاشة على الهاتف أو التابلت لتكبير أزرار اللمس للأطفال.',
        'ابدأ بالمراحل البسيطة لبناء الثقة والمتعة.',
        'احفظ الألعاب المفضلة في المفضلة للوصول السريع لاحقاً.'
      ],
      controlsDesktop: 'Mouse Point, Click & Drag • Simple On-Screen Prompts',
      controlsMobile: 'Single-Tap & Finger Drag Controls'
    },
    'two-player': {
      overviewEn: `${title} is built for instant local head-to-head play on a single screen—no accounts or matchmaking queues required. Share one keyboard with split zones or alternate turns on touchscreens.`,
      overviewAr: `صُممت لعبة ${title} للمنافسة المحلية المباشرة بين لاعبين على نفس الجهاز بدون حسابات أو تحميل.`,
      tipsEn: [
        'Agree on keyboard zones (WASD vs. Arrow keys) and keep palms clear of the laptop trackpad.',
        'In turn-based board games, prioritize center control and corner stability over early captures.',
        'Play best-of-three or best-of-five sets to balance out first-move advantage.'
      ],
      tipsAr: [
        'وزّع أزرار اللعب بوضوح (WASD للاعب الأول والأسهم للثاني).',
        'في الألعاب اللوحية ركّز على السيطرة على المركز والزوايا.',
        'اعتمد نظام الأفضل من 3 أو 5 جولات لضمان منافسة عادلة.'
      ],
      controlsDesktop: 'Player 1: WASD + Space • Player 2: Arrow Keys + Enter',
      controlsMobile: 'Split-Screen Touch Zones or Pass-and-Play Turns'
    },
    strategy: {
      overviewEn: `${title} rewards tactical positioning, resource management, and long-term planning. Build cohesive defenses or unit synergies around natural chokepoints to handle escalating late-game waves.`,
      overviewAr: `تعتمد لعبة ${title} على التخطيط التكتيكي وإدارة الموارد وتوزيع الوحدات بذكاء.`,
      tipsEn: [
        'Place area-damage or slowing units at sharp turns where targets stay in range longer.',
        'Upgrade core defenses to higher tiers before spreading weak level-1 units across the map.',
        'Pair crowd-control effects with high single-target damage for boss encounters.'
      ],
      tipsAr: [
        'ضع الوحدات ذات الضرر الجماعي عند المنعطفات الحادة لزيادة مدة الاستهداف.',
        'طوّر وحداتك الأساسية قبل نشر وحدات ضعيفة في كل مكان.',
        'ادمج التبطيء مع الضرر العالي لهزيمة الزعماء.'
      ],
      controlsDesktop: 'Mouse Left-Click Select & Build • Number Hotkeys 1–5',
      controlsMobile: 'Tap Grid Slots to Place, Upgrade & Trigger Abilities'
    },
    sports: {
      overviewEn: `${title} captures quick-session sports competition using intuitive timing bars and flick mechanics. Consistent release angles and controlled 75–85% power shots produce higher scoring percentages.`,
      overviewAr: `تقدّم لعبة ${title} منافسات رياضية سريعة في المتصفح عبر أشرطة التوقيت أو السحب الدقيق.`,
      tipsEn: [
        'Aim for controlled 80% power rather than maxing out the meter on every shot.',
        'Watch defender or goalkeeper leans before committing to your target corner.',
        'Keep touch or mouse swipes smooth and repeatable for consistent trajectory arcs.'
      ],
      tipsAr: [
        'استهدف قوة تسديد متوازنة حول 80% لضمان الدقة.',
        'راقب حركة الحارس أو المدافع قبل تحديد زاوية التسديد.',
        'حافظ على حركة سحب سلسة ومتناسقة لضبط المسار.'
      ],
      controlsDesktop: 'Mouse Aim & Flick / Arrow Keys + Space Timing',
      controlsMobile: 'Swipe Trajectory & Tap Power Timing'
    },
    multiplayer: {
      overviewEn: `${title} drops you straight into fast-paced arena or territory competition where positioning and risk control decide survival. Playing patiently around map borders early builds momentum for mid-game clashes.`,
      overviewAr: `تدخلك لعبة ${title} مباشرة في منافسات حلبة وسيطرة سريعة حيث يحدد التمركز فرص البقاء.`,
      tipsEn: [
        'Stay near outer borders early on to protect your flank while gathering upgrades.',
        'Keep territory loops compact whenever rivals are visible nearby.',
        'Retreat to safe zones immediately after scoring a big pickup or elimination.'
      ],
      tipsAr: [
        'تحرّك قرب أطراف الخريطة في البداية لحماية ظهرك.',
        'اجعل مسارات السيطرة قصيرة وسريعة عند اقتراب المنافسين.',
        'تراجع إلى منطقتك الآمنة فور تحقيق مكسب كبير.'
      ],
      controlsDesktop: 'Mouse Cursor Steer / WASD Move • Space / Click Boost',
      controlsMobile: 'Virtual Joystick Drag + Action Tap Button'
    },
    action: {
      overviewEn: `${title} tests reaction speed, rhythm, and spatial awareness across escalating stages. Mastering small micro-movements and learning enemy attack patterns lets you survive longer and stack score multipliers.`,
      overviewAr: `تختبر لعبة ${title} سرعة رد الفعل والإيقاع والانتباه البصري عبر مراحل متصاعدة التحدي.`,
      tipsEn: [
        'Use small, controlled micro-dodges rather than sweeping across the entire screen.',
        'Prioritize staying alive over risky bonus pickups when hazards get dense.',
        'Listen for audio cues and steady jump/fire rhythms in fast sequences.'
      ],
      tipsAr: [
        'استخدم حركات تفادي صغيرة ودقيقة بدلاً من التحرك العشوائي.',
        'اجعل البقاء أولوية على جمع النقاط الخطرة.',
        'اعتمد على الإيقاع المنتظم في القفز أو الإطلاق.'
      ],
      controlsDesktop: 'WASD / Arrow Keys Move • Mouse Aim / Space Fire or Jump',
      controlsMobile: 'On-Screen D-Pad / Swipe + Action Tap'
    }
  };

  const p = profiles[category];
  if (p) {
    return {
      overview: isAr ? p.overviewAr : p.overviewEn,
      tips: isAr ? p.tipsAr : p.tipsEn,
      controlsDesktop: p.controlsDesktop,
      controlsMobile: p.controlsMobile
    };
  }
  return {
    overview: isAr
      ? `تندرج لعبة ${title} ضمن مجموعة ألعاب ${catLabel} المختارة على منصة كايراكسو بتقنيات HTML5 و WebGL للعب الفوري.`
      : `${title} belongs to KYRAXO's curated ${catLabel} lineup, running directly on HTML5 and WebGL standards so you can jump in, refine your timing over repeated runs, and track personal high scores locally.`,
    tips: isAr
      ? ['استخدم وضع ملء الشاشة للتركيز الأفضل.', 'استغل الجولة الأولى لفهم فيزياء اللعبة.', 'احفظ اللعبة في المفضلة للرجوع إليها سريعاً.']
      : ['Switch to Theatre or Fullscreen mode for an unobstructed view of the action.', 'Use the opening round to learn core physics, hitboxes, and multiplier triggers.', 'Bookmark this title in Favorites to resume high-score runs quickly.'],
    controlsDesktop: 'WASD / Arrow Keys & Mouse Click / Spacebar',
    controlsMobile: 'Responsive Touch Tap, Swipe & Drag'
  };
}

function generateGamePreRenderHtml(game, gamesCatalog, ssrLang = 'en', localeSeo = null, catSeoEntry = null, guidesList = []) {
  const isAr = ssrLang === 'ar';
  const gameTitle = (isAr ? game.titleAr : game.title) || game.title || 'Play Online Game';
  const rawFullDesc = isAr
    ? (game.descriptionAr || game.seoDescriptionAr || game.description)
    : (game.description || game.seoDescription);
  const gameDesc = (rawFullDesc || `Play ${gameTitle} online for free on KYRAXO. Instant browser play, no download needed.`).replace(/\s+/g, ' ').trim();
  const category = (game.category || 'arcade').toLowerCase();
  const catLabel = getCatSeoField(catSeoEntry, 'name', ssrLang) || category;
  const gameMetaCopy = (localeSeo && localeSeo.game) || {};
  const controlsHeading = gameMetaCopy.controlsHeading || '🎮 How to Play & Controls';
  const relatedHeading = (gameMetaCopy.relatedHeading || 'More Free Online Games in {category}').replace('{category}', escapeHtml(catLabel));
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const catUrl = buildLocalizedRelPath(`/category/${encodeURIComponent(category)}`, ssrLang);
  const rawBench = isAr ? (game.benchmarkGameAr || game.benchmarkGame) : game.benchmarkGame;

  const specificTags = Array.isArray(game.tags)
    ? game.tags.filter(t => t && !GENERIC_SEO_TAGS.has(String(t).toLowerCase().trim())).slice(0, 6)
    : [];
  const editorial = getSsrGenreEditorial(category, gameTitle, catLabel, isAr);

  const ratingLine = game.rating && game.ratingCount
    ? `Rated <strong>${escapeHtml(String(game.rating))}/5.0</strong> across ${escapeHtml(String(game.ratingCount))} player reviews`
    : `Curated ${escapeHtml(catLabel)} browser release`;
  const tagNarrative = specificTags.length > 0
    ? `Key gameplay themes in ${escapeHtml(gameTitle)} include <strong>${specificTags.map(t => escapeHtml(t)).join(', ')}</strong>.`
    : `${escapeHtml(gameTitle)} delivers focused ${escapeHtml(catLabel)} pacing designed for quick browser sessions.`;
  const releaseLabel = game.releaseDate ? ` • Catalog Date: ${escapeHtml(String(game.releaseDate).slice(0, 10))}` : '';

  const benchmarkBox = rawBench ? `
    <div style="background:#1e1b4b;border:1px solid #4338ca;border-radius:14px;padding:16px 20px;margin-bottom:24px;">
      <span style="color:#a5b4fc;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;display:block;margin-bottom:4px;">🔥 Browser Alternative</span>
      <h3 style="color:#ffffff;font-size:15px;margin:0 0 6px 0;">Enjoy games like ${escapeHtml(rawBench)}?</h3>
      <p style="color:#c7d2fe;font-size:13px;line-height:1.6;margin:0;">${escapeHtml(gameTitle)} offers instant browser gameplay inspired by ${escapeHtml(rawBench)} with zero installation required.</p>
    </div>` : '';

  const gameInstructions = ((isAr ? game.instructionsAr : game.instructions) || game.instructions || `Use ${editorial.controlsDesktop} on desktop or ${editorial.controlsMobile} on mobile.`).trim();

  const controlsBox = `
    <div style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:20px;margin-bottom:24px;">
      <h2 style="font-size:18px;font-weight:bold;color:#38bdf8;margin-bottom:12px;">${escapeHtml(controlsHeading)}</h2>
      <p style="color:#cbd5e1;font-size:14px;line-height:1.7;margin-bottom:14px;">${escapeHtml(gameInstructions)}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <div style="background:#0d1117;border:1px solid #21262d;padding:8px 14px;border-radius:10px;font-size:13px;color:#e2e8f0;">
          <strong style="color:#38bdf8;display:block;margin-bottom:4px;font-size:11px;text-transform:uppercase;">Desktop</strong>
          <span>${escapeHtml(editorial.controlsDesktop)}</span>
        </div>
        <div style="background:#0d1117;border:1px solid #21262d;padding:8px 14px;border-radius:10px;font-size:13px;color:#e2e8f0;">
          <strong style="color:#38bdf8;display:block;margin-bottom:4px;font-size:11px;text-transform:uppercase;">Mobile &amp; Tablet</strong>
          <span>${escapeHtml(editorial.controlsMobile)}</span>
        </div>
      </div>
    </div>`;

  const editorialSection = `
    <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:20px;margin-bottom:24px;">
      <h2 style="font-size:18px;font-weight:bold;color:#38bdf8;margin-bottom:10px;">${escapeHtml(gameTitle)} — Gameplay Breakdown &amp; Strategy</h2>
      <p style="color:#cbd5e1;font-size:14px;line-height:1.7;margin-bottom:12px;">${tagNarrative} ${ratingLine}${releaseLabel}.</p>
      <p style="color:#cbd5e1;font-size:14px;line-height:1.7;margin-bottom:14px;">${escapeHtml(editorial.overview)}</p>
      <h3 style="font-size:15px;font-weight:bold;color:#ffffff;margin-bottom:8px;">Top Tips for ${escapeHtml(gameTitle)}</h3>
      <ul style="color:#94a3b8;font-size:14px;line-height:1.75;margin:0;padding-left:20px;">
        ${editorial.tips.map(tip => `<li>${escapeHtml(tip)}</li>`).join('')}
      </ul>
    </section>`;

  const faqSection = `
    <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:20px;margin-bottom:28px;">
      <h2 style="font-size:18px;font-weight:bold;color:#38bdf8;margin-bottom:14px;">Quick Answers About ${escapeHtml(gameTitle)}</h2>
      <details style="margin-bottom:12px;border-bottom:1px solid #21262d;padding-bottom:12px;" open>
        <summary style="font-weight:bold;color:#ffffff;cursor:pointer;font-size:14px;">What is the goal in ${escapeHtml(gameTitle)}?</summary>
        <p style="color:#94a3b8;font-size:13px;line-height:1.6;margin-top:8px;">${escapeHtml(gameDesc)} ${escapeHtml(gameInstructions)}</p>
      </details>
      <details style="margin-bottom:4px;">
        <summary style="font-weight:bold;color:#ffffff;cursor:pointer;font-size:14px;">Which devices support ${escapeHtml(gameTitle)}?</summary>
        <p style="color:#94a3b8;font-size:13px;line-height:1.6;margin-top:8px;">${escapeHtml(gameTitle)} runs in modern desktop and mobile browsers (${escapeHtml(editorial.controlsDesktop)} / ${escapeHtml(editorial.controlsMobile)}) without plugins or downloads.</p>
      </details>
    </section>`;

  const tagBadges = specificTags.length > 0
    ? specificTags.map(t => `<span style="background:#21262d;color:#cbd5e1;padding:5px 12px;border-radius:20px;font-size:12px;font-weight:bold;">#${escapeHtml(t)}</span>`).join('')
    : '';

  const tagsSection = `
    <div style="margin-bottom:32px;">
      <h3 style="font-size:13px;font-weight:bold;color:#64748b;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px;">Game Tags &amp; Genre</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="${catUrl}" style="background:#1e293b;color:#38bdf8;padding:5px 12px;border-radius:20px;font-size:12px;text-decoration:none;font-weight:bold;">#${escapeHtml(category)}</a>
        ${tagBadges}
      </div>
    </div>`;

  const fallbackRelated = selectRotatingRelatedGames(game, gamesCatalog, category, 12);
  const matchedGuide = findMatchingGuide(category, guidesList);
  const guideCrossLinkHtml = matchedGuide
    ? `<p style="color:#cbd5e1;font-size:14px;line-height:1.7;margin-top:8px;"><strong>Related Editorial Guide:</strong> <a href="${buildLocalizedRelPath(`/guides/${encodeURIComponent(matchedGuide.slug)}`, ssrLang)}" style="color:#38bdf8;font-weight:bold;text-decoration:none;">${escapeHtml(isAr ? (matchedGuide.titleAr || matchedGuide.title) : matchedGuide.title)} &rarr;</a></p>`
    : '';

  const relatedLinks = fallbackRelated.map(r => `
    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:12px;">
      <a href="${buildLocalizedRelPath(`/game/${encodeURIComponent(r.slug)}`, ssrLang)}" style="color:#ffffff;text-decoration:none;font-weight:bold;display:block;font-size:14px;margin-bottom:4px;">${escapeHtml(isAr ? (r.titleAr || r.title) : r.title)}</a>
      <span style="color:#38bdf8;font-size:11px;text-transform:capitalize;">${escapeHtml(r.category || 'Arcade')}</span>
    </div>
  `).join('');

  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="${buildLocalizedRelPath('/category/arcade', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="${buildLocalizedRelPath('/category/action', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Action</a>
        <a href="${buildLocalizedRelPath('/category/puzzle', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Puzzle</a>
        <a href="${buildLocalizedRelPath('/category/racing', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Racing</a>
        <a href="${buildLocalizedRelPath('/category/sports', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Sports</a>
        <a href="${buildLocalizedRelPath('/category/kids', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Kids</a>
        <a href="${buildLocalizedRelPath('/category/strategy', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Strategy</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:24px auto;padding:0 16px;">
      <nav aria-label="Breadcrumb" style="font-size:13px;color:#64748b;margin-bottom:16px;">
        <a href="${homeUrl}" style="color:#00f2fe;text-decoration:none;">Home</a> &gt; 
        <a href="${catUrl}" style="color:#00f2fe;text-decoration:none;text-transform:capitalize;">${escapeHtml(catLabel)}</a> &gt; 
        <span style="color:#e2e8f0;">${escapeHtml(gameTitle)}</span>
      </nav>
      <article>
        <h1 style="font-size:32px;font-weight:900;color:#ffffff;margin-bottom:12px;">${escapeHtml(gameTitle)} — Play Online Free</h1>
        <p style="font-size:16px;color:#cbd5e1;line-height:1.7;margin-bottom:24px;">${escapeHtml(gameDesc)}</p>
        
        ${benchmarkBox}

        ${editorialSection}

        ${controlsBox}

        <div style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:20px;margin-bottom:24px;">
          <h2 style="font-size:18px;font-weight:bold;color:#38bdf8;margin-bottom:10px;">Game Profile</h2>
          <ul style="color:#94a3b8;font-size:14px;line-height:1.8;margin:0;padding-left:20px;">
            <li><strong>Genre:</strong> <a href="${catUrl}" style="color:#38bdf8;text-decoration:none;text-transform:capitalize;">${escapeHtml(catLabel)}</a></li>
            <li><strong>Player Rating:</strong> ${ratingLine}</li>
          </ul>
          ${guideCrossLinkHtml}
        </div>

        ${faqSection}

        ${tagsSection}

        <section style="margin-top:40px;">
          <h2 style="font-size:22px;font-weight:bold;color:#ffffff;margin-bottom:16px;">${relatedHeading}</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:14px;">
            ${relatedLinks}
          </div>
        </section>
      </article>
    </main>
    ${buildSsrFooterHtml(`/game/${encodeURIComponent(game.slug)}`)}`;
}

function generateCategoryPreRenderHtml(catSlug, gamesInCat, catSeoEntry, ssrLang = 'en', page = 1) {
  const perPage = 60;
  const totalPages = Math.max(1, Math.ceil(gamesInCat.length / perPage));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIdx = (safePage - 1) * perPage;
  const pagedGames = gamesInCat.slice(startIdx, startIdx + perPage);

  const catName = getCatSeoField(catSeoEntry, 'name', ssrLang) || (catSlug.charAt(0).toUpperCase() + catSlug.slice(1));
  const baseHeading = getCatSeoField(catSeoEntry, 'h1', ssrLang) || `Free Online ${catName} Games`;
  const heading = safePage > 1 ? `${baseHeading} — Page ${safePage}` : baseHeading;
  const intro = getCatSeoField(catSeoEntry, 'intro', ssrLang) || `Explore and play the top free online ${catName} games on KYRAXO. All games are instant browser games with no downloads required.`;
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const catBaseRel = buildLocalizedRelPath(`/category/${encodeURIComponent(catSlug)}`, ssrLang);

  const gameGrid = pagedGames.map(g => `
    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:12px;">
      <a href="${buildLocalizedRelPath(`/game/${encodeURIComponent(g.slug)}`, ssrLang)}" style="color:#ffffff;text-decoration:none;font-weight:bold;display:block;font-size:14px;margin-bottom:4px;">${escapeHtml(ssrLang === 'ar' ? (g.titleAr || g.title) : g.title)}</a>
      <span style="color:#38bdf8;font-size:11px;text-transform:capitalize;">${escapeHtml(g.category || catName)}</span>
    </div>
  `).join('');

  let paginationHtml = '';
  if (totalPages > 1) {
    const pageHref = (p) => (p === 1 ? catBaseRel : `${catBaseRel}?page=${p}`);
    const pageLinks = [];
    if (safePage > 1) {
      pageLinks.push(`<a href="${pageHref(safePage - 1)}" style="padding:8px 14px;background:#161b22;border:1px solid #30363d;border-radius:8px;color:#38bdf8;text-decoration:none;font-weight:bold;font-size:13px;">&larr; Previous</a>`);
    }
    for (let p = 1; p <= totalPages; p++) {
      const isCurrent = p === safePage;
      pageLinks.push(`<a href="${pageHref(p)}" style="padding:8px 12px;background:${isCurrent ? '#0284c7' : '#161b22'};border:1px solid ${isCurrent ? '#38bdf8' : '#30363d'};border-radius:8px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:13px;"${isCurrent ? ' aria-current="page"' : ''}>${p}</a>`);
    }
    if (safePage < totalPages) {
      pageLinks.push(`<a href="${pageHref(safePage + 1)}" style="padding:8px 14px;background:#161b22;border:1px solid #30363d;border-radius:8px;color:#38bdf8;text-decoration:none;font-weight:bold;font-size:13px;">Next &rarr;</a>`);
    }
    paginationHtml = `
      <nav aria-label="Pagination" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:28px;">
        ${pageLinks.join('')}
      </nav>`;
  }

  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="${buildLocalizedRelPath('/category/arcade', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="${buildLocalizedRelPath('/category/action', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Action</a>
        <a href="${buildLocalizedRelPath('/category/puzzle', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Puzzle</a>
        <a href="${buildLocalizedRelPath('/category/racing', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Car &amp; Racing</a>
        <a href="${buildLocalizedRelPath('/category/sports', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Sports</a>
        <a href="${buildLocalizedRelPath('/category/kids', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Kids</a>
      </nav>
    </header>
    <main style="max-width:1100px;margin:24px auto;padding:0 16px;">
      <nav aria-label="Breadcrumb" style="font-size:13px;color:#64748b;margin-bottom:16px;">
        <a href="${homeUrl}" style="color:#00f2fe;text-decoration:none;">Home</a> &gt; 
        <span style="color:#e2e8f0;text-transform:capitalize;">${escapeHtml(catName)}</span>
      </nav>
      <section style="margin-bottom:32px;">
        <h1 style="font-size:32px;font-weight:900;color:#ffffff;margin-bottom:12px;">${escapeHtml(heading)}</h1>
        <p style="font-size:15px;color:#cbd5e1;line-height:1.7;">${escapeHtml(intro)}</p>
      </section>
      <section>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:14px;">
          ${gameGrid}
        </div>
        ${paginationHtml}
      </section>
      <section style="margin-top:40px;background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;color:#cbd5e1;line-height:1.7;">
        <h2 style="font-size:20px;font-weight:bold;color:#ffffff;margin:0 0 12px;">About ${escapeHtml(catName)} Browser Games on KYRAXO</h2>
        <p style="font-size:14px;margin:0 0 12px;">Our ${escapeHtml(catName)} collection brings together ${gamesInCat.length} curated HTML5 and WebGL titles engineered to launch instantly in modern browsers without installers, plugins, or account sign-ups. Every game supports responsive scaling for desktop monitors, laptops, tablets, and mobile phones.</p>
        <p style="font-size:14px;margin:0 0 12px;">For the smoothest gameplay experience, try switching to Theatre or Fullscreen mode inside the game player toolbar. Desktop players can rely on WASD, Arrow keys, or mouse precision, while mobile visitors enjoy native touch controls.</p>
        <p style="font-size:14px;margin:0;"><a href="${buildLocalizedRelPath('/guides', ssrLang)}" style="color:#38bdf8;font-weight:bold;text-decoration:none;">Explore strategy tips and browser gaming guides in our Editorial Hub &rarr;</a></p>
      </section>
    </main>
    ${buildSsrFooterHtml(`/category/${catSlug}`)}`;
}

function generateHomePreRenderHtml(gamesCatalog, ssrLang = 'en', localeSeo = null, categorySeoMap = {}) {
  const categories = [
    'action', 'arcade', 'puzzle', 'racing', 'sports', 
    'adventure', 'casual', 'kids', 'two-player', 'multiplayer', 'strategy'
  ];
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const homeCopy = (localeSeo && localeSeo.home) || {};
  const h1 = homeCopy.h1 || 'KYRAXO — Play Free Online Browser Games';
  const subtitle = homeCopy.subtitle || 'Play over 3,200 free online games without downloading on mobile and desktop. Enjoy instant browser games including car racing, puzzle, shooting, 2-player, online multiplayer, and kids games.';
  const popularTitle = homeCopy.popularTitle || 'Most Popular Free Online Browser Games';

  const catNav = categories.map(c => {
    const label = getCatSeoField(categorySeoMap[c], 'name', ssrLang) || `${c} Games`;
    return `
    <a href="${buildLocalizedRelPath(`/category/${c}`, ssrLang)}" style="display:inline-block;padding:8px 16px;margin:4px;background:#161b22;border:1px solid #30363d;border-radius:12px;color:#38bdf8;text-decoration:none;font-weight:bold;font-size:13px;">${escapeHtml(label)}</a>`;
  }).join('');

  const featured = gamesCatalog.slice(0, 48);
  const gameGrid = featured.map(g => `
    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:12px;">
      <a href="${buildLocalizedRelPath(`/game/${encodeURIComponent(g.slug)}`, ssrLang)}" style="color:#ffffff;text-decoration:none;font-weight:bold;display:block;font-size:14px;margin-bottom:4px;">${escapeHtml(ssrLang === 'ar' ? (g.titleAr || g.title) : g.title)}</a>
      <span style="color:#38bdf8;font-size:11px;text-transform:capitalize;">${escapeHtml(g.category || 'Arcade')}</span>
    </div>
  `).join('');

  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="${buildLocalizedRelPath('/category/arcade', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="${buildLocalizedRelPath('/category/action', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Action</a>
        <a href="${buildLocalizedRelPath('/category/puzzle', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Puzzle</a>
        <a href="${buildLocalizedRelPath('/category/racing', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Racing</a>
        <a href="${buildLocalizedRelPath('/category/sports', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Sports</a>
        <a href="${buildLocalizedRelPath('/category/kids', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Kids</a>
        <a href="${buildLocalizedRelPath('/category/strategy', ssrLang)}" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Strategy</a>
      </nav>
    </header>
    <main style="max-width:1100px;margin:24px auto;padding:0 16px;">
      <section style="text-align:center;padding:32px 16px;">
        <h1 style="font-size:36px;font-weight:900;color:#ffffff;margin-bottom:12px;">${escapeHtml(h1)}</h1>
        <p style="font-size:16px;color:#cbd5e1;max-width:760px;margin:0 auto 24px;line-height:1.7;">
          ${escapeHtml(subtitle)}
        </p>
        <div style="margin-top:16px;">${catNav}</div>
      </section>

      <section style="margin-top:40px;">
        <h2 style="font-size:24px;font-weight:bold;color:#ffffff;margin-bottom:20px;">${escapeHtml(popularTitle)}</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:14px;">
          ${gameGrid}
        </div>
      </section>

      <section style="margin-top:48px;background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;color:#cbd5e1;line-height:1.7;">
        <h2 style="font-size:22px;font-weight:bold;color:#ffffff;margin:0 0 12px;">KYRAXO Editorial Guide: Instant Browser Play &amp; Safety</h2>
        <p style="font-size:14px;margin:0 0 10px;">Every title published on KYRAXO is curated for immediate browser compatibility using HTML5 Canvas and WebGL standards, removing downloads and plugin barriers on desktop and mobile phones.</p>
        <p style="font-size:14px;margin:0 0 12px;">Locally hosted originals execute inside isolated browser sandboxes and undergo static security checks before listing, while dedicated Kids &amp; Puzzle genres offer family-friendly learning and logic activities.</p>
        <h3 style="font-size:17px;font-weight:bold;color:#38bdf8;margin:16px 0 8px;">Featured Strategy &amp; Gaming Guides</h3>
        <ul style="font-size:14px;line-height:1.8;margin:0 0 12px;padding-left:20px;">
          <li><a href="${buildLocalizedRelPath('/guides/how-html5-webgl-browser-games-work-without-downloads', ssrLang)}" style="color:#ffffff;text-decoration:none;">How Modern HTML5 &amp; WebGL Browser Games Run Instantly Without Downloads</a></li>
          <li><a href="${buildLocalizedRelPath('/guides/mastering-browser-racing-games-drifting-physics-guide', ssrLang)}" style="color:#ffffff;text-decoration:none;">Mastering Browser Racing Games: Drifting, Apex Lines &amp; Speed Control</a></li>
          <li><a href="${buildLocalizedRelPath('/guides/best-puzzle-brain-games-for-daily-focus-and-logic', ssrLang)}" style="color:#ffffff;text-decoration:none;">Best Browser Puzzle &amp; Logic Games to Train Focus, Memory &amp; Spatial Thinking</a></li>
          <li><a href="${buildLocalizedRelPath('/guides/safe-online-games-for-kids-parents-guide', ssrLang)}" style="color:#ffffff;text-decoration:none;">Safe Free Online Games for Kids: A Parent&apos;s Guide to Creative &amp; Educational Play</a></li>
        </ul>
        <p style="font-size:14px;margin:0;"><a href="${buildLocalizedRelPath('/guides', ssrLang)}" style="color:#38bdf8;font-weight:bold;text-decoration:none;">Read all 10 original Browser Gaming Strategy &amp; Safety Guides &rarr;</a></p>
      </section>
    </main>
    ${buildSsrFooterHtml('/')}`;
}

function generateGuidesIndexPreRenderHtml(guidesList, ssrLang = 'en') {
  const isAr = ssrLang === 'ar';
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const cards = (guidesList || []).map(g => `
    <article style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:20px;margin-bottom:16px;">
      <span style="color:#38bdf8;font-size:11px;font-weight:bold;text-transform:uppercase;">${escapeHtml(g.category || 'guide')} • ${escapeHtml(g.readingTime || '5 min read')}</span>
      <h2 style="font-size:20px;font-weight:800;margin:8px 0;"><a href="${buildLocalizedRelPath(`/guides/${encodeURIComponent(g.slug)}`, ssrLang)}" style="color:#ffffff;text-decoration:none;">${escapeHtml(isAr ? (g.titleAr || g.title) : g.title)}</a></h2>
      <p style="color:#cbd5e1;font-size:14px;line-height:1.6;margin:0;">${escapeHtml(isAr ? (g.excerptAr || g.excerpt) : g.excerpt)}</p>
    </article>`).join('');

  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;">KYRAXO EDITORIAL</a>
    </header>
    <main style="max-width:960px;margin:24px auto;padding:0 16px;">
      <h1 style="font-size:32px;font-weight:900;color:#ffffff;margin-bottom:12px;">${isAr ? 'أدلة واستراتيجيات ألعاب المتصفح' : 'Original Browser Gaming Guides, Strategy & Safety Resources'}</h1>
      <p style="color:#cbd5e1;font-size:15px;line-height:1.7;margin-bottom:12px;">${isAr ? 'مقالات تعليمية وأدلة احترافية لمساعدتك على إتقان ألعاب المتصفح المجانية بأمان.' : 'In-depth strategy guides, HTML5 & WebGL explainers, and family safety resources written by the KYRAXO Editorial Team.'}</p>
      <p style="color:#94a3b8;font-size:14px;line-height:1.7;margin-bottom:16px;">${isAr ? 'سواء كنت لاعبًا مبتدئًا تكتشف ألعاب المتصفح لأول مرة، أو لاعبًا محترفًا يسعى لتحسين أدائه، فإن أدلتنا تقدم محتوى تعليميًا عميقًا ومدروسًا بعناية من فريق تحرير KYRAXO.' : 'Whether you are a first-time player discovering browser games or a veteran competitor pushing for high scores, the KYRAXO Editorial Team produces carefully researched, practical guides that help you improve faster and enjoy games more deeply. Each guide is written by an experienced gamer, fact-checked for accuracy, and updated regularly to reflect new titles and techniques.'}</p>
      <p style="color:#94a3b8;font-size:14px;line-height:1.7;margin-bottom:28px;">${isAr ? 'تغطي مكتبتنا التحريرية أساسيات تقنية HTML5 وWebGL، وأساليب سباق السيارات والانجراف، واستراتيجيات ألعاب الذكاء، وأفضل الممارسات للعب الآمن للأطفال، وأساليب اللعب التنافسي في الوضع متعدد اللاعبين.' : 'Our editorial library covers HTML5 and WebGL technical fundamentals, racing drift physics, puzzle logic frameworks, safe kids gaming best practices, two-player cooperative tactics, strategy tower defense optimization, action reflex training, and multiplayer territory control — plus device-specific guides for mobile and desktop players. Browse all 10 original guides below, each with 750 to 900 words of original expert content.'}</p>
      ${cards}
    </main>
    ${buildSsrFooterHtml('/guides')}`;
}

function generateGuideDetailPreRenderHtml(guide, guidesList, ssrLang = 'en') {
  const isAr = ssrLang === 'ar';
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const guidesUrl = buildLocalizedRelPath('/guides', ssrLang);
  const title = isAr ? (guide.titleAr || guide.title) : guide.title;
  const excerpt = isAr ? (guide.excerptAr || guide.excerpt) : guide.excerpt;
  const sectionsHtml = (guide.sections || []).map(sec => `
    <section style="margin-bottom:24px;">
      <h2 style="font-size:22px;font-weight:800;color:#ffffff;margin:0 0 10px;">${escapeHtml(sec.heading)}</h2>
      ${(sec.paragraphs || []).map(p => `<p style="color:#cbd5e1;font-size:15px;line-height:1.8;margin:0 0 12px;">${escapeHtml(p)}</p>`).join('')}
    </section>`).join('');

  const takeawaysHtml = (guide.keyTakeaways || []).map(k => `<li style="margin-bottom:6px;">${escapeHtml(k)}</li>`).join('');

  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;">KYRAXO EDITORIAL</a>
    </header>
    <main style="max-width:860px;margin:24px auto;padding:0 16px;">
      <nav style="font-size:13px;color:#64748b;margin-bottom:16px;">
        <a href="${homeUrl}" style="color:#00f2fe;text-decoration:none;">Home</a> &gt; 
        <a href="${guidesUrl}" style="color:#00f2fe;text-decoration:none;">Gaming Guides</a> &gt; 
        <span style="color:#e2e8f0;">${escapeHtml(title)}</span>
      </nav>
      <article style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:28px;">
        <p style="color:#38bdf8;font-size:12px;font-weight:bold;text-transform:uppercase;margin:0 0 8px;">${escapeHtml(guide.category)} • ${escapeHtml(guide.readingTime)} • ${escapeHtml(guide.author)}</p>
        <h1 style="font-size:30px;font-weight:900;color:#ffffff;margin:0 0 14px;">${escapeHtml(title)}</h1>
        <p style="color:#cbd5e1;font-size:16px;line-height:1.7;margin:0 0 24px;">${escapeHtml(excerpt)}</p>
        <div style="background:#0d1117;border:1px solid #21262d;border-radius:12px;padding:18px;margin-bottom:24px;">
          <h2 style="font-size:15px;color:#38bdf8;margin:0 0 10px;">Key Takeaways</h2>
          <ul style="color:#e2e8f0;font-size:14px;line-height:1.7;margin:0;padding-left:20px;">${takeawaysHtml}</ul>
        </div>
        ${sectionsHtml}
      </article>
    </main>
    ${buildSsrFooterHtml(`/guides/${encodeURIComponent(guide.slug)}`)}`;
}

function generateCollectionPreRenderHtml(heading, intro, gamesSubset, ssrLang = 'en', baseRoute = '/trending') {
  const homeUrl = buildLocalizedRelPath('/', ssrLang);
  const cards = gamesSubset.slice(0, 48).map(g => `
    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:12px;">
      <a href="${buildLocalizedRelPath(`/game/${encodeURIComponent(g.slug)}`, ssrLang)}" style="color:#ffffff;text-decoration:none;font-weight:bold;display:block;font-size:14px;margin-bottom:4px;">${escapeHtml(ssrLang === 'ar' ? (g.titleAr || g.title) : g.title)}</a>
      <p style="color:#94a3b8;font-size:12px;margin:4px 0 0;line-height:1.5;">${escapeHtml((g.description || '').slice(0, 110))}</p>
    </div>
  `).join('');
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;">KYRAXO ARCADE</a>
    </header>
    <main style="max-width:1100px;margin:24px auto;padding:0 16px;">
      <h1 style="font-size:30px;font-weight:900;color:#ffffff;margin-bottom:10px;">${escapeHtml(heading)}</h1>
      <p style="font-size:15px;color:#cbd5e1;line-height:1.7;margin-bottom:24px;">${escapeHtml(intro)}</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;">${cards}</div>
    </main>
    ${buildSsrFooterHtml(baseRoute)}`;
}

function generateCategoriesPreRenderHtml(gamesCatalog, ssrLang = 'en', localeSeo = null, categorySeoMap = {}) {
  const cats = [
    ['action', 'Action Games', 'Fast-paced reflexes, combat challenges, and precision arcade missions.'],
    ['arcade', 'Arcade Games', 'Timeless score-chasing browser classics and modern retro hits.'],
    ['puzzle', 'Puzzle & Logic Games', 'Brain-teasers, tile matching, word challenges, and spatial reasoning.'],
    ['racing', 'Racing & Driving Games', 'High-speed drift tracks, highway traffic dodgers, and kart championships.'],
    ['sports', 'Sports Games', 'Basketball, soccer penalty shootouts, tennis rallies, and billiards.'],
    ['adventure', 'Adventure Games', 'Platform quests, dungeon exploration, and story-driven browser worlds.'],
    ['casual', 'Casual Games', 'Relaxing tap-and-play titles ideal for quick sessions anywhere.'],
    ['kids', 'Kids & Educational Games', 'Safe learning studios covering Arabic & English letters, counting, and art.'],
    ['two-player', 'Two-Player Games', 'Head-to-head local arcade duels shareable on a single screen.'],
    ['multiplayer', 'Multiplayer Games', 'Competitive territory battles and arena challenges.'],
    ['strategy', 'Strategy & Board Games', 'Tactical tower defense, chess, checkers, Go, and turn-based planning.'],
  ];
  const counts = new Map();
  gamesCatalog.forEach(g => { const c = (g.category || '').toLowerCase(); counts.set(c, (counts.get(c) || 0) + 1); });
  const hubCopy = (localeSeo && localeSeo.categoriesHub) || {};
  const heading = hubCopy.h1 || 'All Free Online Game Categories on KYRAXO';
  const subtitle = hubCopy.subtitle || 'Browse our curated library of over 3,200 free online browser games organized by genre — car games, puzzle, action, 2 player, multiplayer, and kids games with no downloads.';
  const homeUrl = buildLocalizedRelPath('/', ssrLang);

  const cards = cats.map(([slug, label, summary]) => {
    const seoEntry = categorySeoMap[slug];
    const locName = getCatSeoField(seoEntry, 'name', ssrLang) || label;
    const locDesc = getCatSeoField(seoEntry, 'intro', ssrLang) || summary;
    return `
    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:16px;">
      <a href="${buildLocalizedRelPath(`/category/${slug}`, ssrLang)}" style="color:#38bdf8;font-weight:bold;font-size:16px;text-decoration:none;">${escapeHtml(locName)} (${counts.get(slug) || 0})</a>
      <p style="color:#94a3b8;font-size:13px;margin:8px 0 0;line-height:1.5;">${escapeHtml(locDesc)}</p>
    </div>`;
  }).join('');
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;">
      <a href="${homeUrl}" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;">KYRAXO ARCADE</a>
    </header>
    <main style="max-width:1100px;margin:24px auto;padding:0 16px;">
      <h1 style="font-size:32px;font-weight:900;color:#ffffff;margin-bottom:10px;">${escapeHtml(heading)}</h1>
      <p style="font-size:15px;color:#cbd5e1;line-height:1.7;margin-bottom:24px;">${escapeHtml(subtitle)}</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;">${cards}</div>
    </main>
    ${buildSsrFooterHtml('/categories')}`;
}

function generatePrivacyPreRenderHtml() {
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="/" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="/" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Home</a>
        <a href="/category/arcade" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="/about" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">About</a>
        <a href="/privacy" style="color:#00f2fe;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Privacy</a>
        <a href="/contact" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Contact</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:28px auto;padding:0 20px;color:#cbd5e1;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;">
      <h1 style="color:#ffffff;font-size:32px;font-weight:900;margin-bottom:8px;">KYRAXO Privacy Policy</h1>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:24px;">Effective & Last Updated: November 2026 • Full Google AdSense, GDPR & CCPA Compliance</p>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">1. Introduction & Overview</h2>
        <p>KYRAXO (<a href="https://kyraxo.com" style="color:#38bdf8;">https://kyraxo.com</a>) operates a free online HTML5 gaming platform accessible worldwide. We respect your privacy and are committed to safeguarding personal information while maintaining full transparency regarding the technologies utilized to support our free gaming services.</p>
      </section>

      <section style="background:#1e1b4b;border:1px solid #4338ca;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#ffffff;font-size:20px;margin-top:0;">2. Third-Party Advertising & Google AdSense Compliance (Mandatory Disclosures)</h2>
        <p style="color:#c7d2fe;">To keep our gaming library 100% free with no paid subscriptions or registration requirements, we display digital advertisements served by reputable third-party advertising networks, primarily <strong>Google LLC</strong> and its <strong>Google AdSense</strong> program.</p>
        <ul style="color:#e0e7ff;padding-left:20px;">
          <li style="margin-bottom:10px;"><strong>Third-Party Vendors & Google Cookies:</strong> Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to KYRAXO (<a href="https://kyraxo.com" style="color:#a5b4fc;">kyraxo.com</a>) and/or other websites on the Internet.</li>
          <li style="margin-bottom:10px;"><strong>DoubleClick / DART Cookies:</strong> Google's use of advertising cookies enables it and its partners to serve ads to our users based on their visits to our site and/or other sites across the Internet.</li>
          <li style="margin-bottom:10px;"><strong>Personalized Advertising Opt-Out:</strong> Users may opt out of personalized advertising at any time by visiting <a href="https://adssettings.google.com" style="color:#38bdf8;font-weight:bold;">Google Ads Settings</a> (or <a href="https://myadcenter.google.com" style="color:#38bdf8;">My Ad Center</a>). Alternatively, users can opt out of third-party vendor cookies for personalized advertising by visiting the <a href="https://www.aboutads.info/choices/" style="color:#38bdf8;font-weight:bold;">Digital Advertising Alliance WebChoices Tool</a>, the <a href="https://www.youronlinechoices.com/" style="color:#38bdf8;font-weight:bold;">European Interactive Digital Advertising Alliance</a>, or the <a href="https://optout.networkadvertising.org/" style="color:#38bdf8;font-weight:bold;">Network Advertising Initiative Opt-Out Page</a>.</li>
        </ul>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">3. Certified Digital Sellers & ads.txt Verification</h2>
        <p>In accordance with IAB Tech Lab standards, KYRAXO maintains a public authorized digital sellers declaration available at <a href="https://kyraxo.com/ads.txt" style="color:#38bdf8;font-family:monospace;">https://kyraxo.com/ads.txt</a>. We partner with verified digital ad exchanges including Google Ad Manager, GamePix, OpenX, PubMatic, Index Exchange, Rubicon Project, Magnite, Amazon APS, and Criteo.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">4. Information Collected & Local Storage</h2>
        <p>We practice strict data minimization. We do not require account registration or collect names, addresses, or credit cards. The technical data processed includes:</p>
        <ul style="padding-left:20px;color:#94a3b8;">
          <li><strong>Local Browser Storage (localStorage):</strong> Game progress, unlocked levels, and high scores are stored entirely within the client's local web browser and never transmitted to our remote servers.</li>
          <li><strong>Aggregated Telemetry:</strong> Anonymized screen resolution, browser version, and device type for WebGL/HTML5 optimization.</li>
          <li><strong>Analytics:</strong> Aggregated page view counts with IP anonymization enabled.</li>
        </ul>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">5. GDPR (European Economic Area & UK) Rights</h2>
        <p>Under Regulation (EU) 2016/679 (General Data Protection Regulation), users in the European Economic Area hold the right to access, rectify, restrict, erase, or object to data processing. Users may update cookie consent preferences at any time via our <a href="/cookies" style="color:#38bdf8;">Cookie Policy Page</a> or by emailing our Data Protection contact at <a href="mailto:privacy@kyraxo.com" style="color:#38bdf8;font-weight:bold;">privacy@kyraxo.com</a>.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">6. California Consumer Privacy Rights (CCPA / CPRA)</h2>
        <p>Under the California Consumer Privacy Act and California Privacy Rights Act, California consumers have the right to know what personal information is collected, request deletion, and opt-out of the sale or sharing of digital advertising identifiers ("Do Not Sell or Share My Personal Information") via our opt-out links above.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">7. Children's Online Privacy Protection Act (COPPA & GDPR-K)</h2>
        <p>KYRAXO is a general audience gaming portal. We do not knowingly collect personal identifiable information from children under 13 years of age (or under 16 in the European Union). Games in our "Kids" category are vetted for family safety and do not employ behavioral tracking.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">8. Contact Information</h2>
        <p>For inquiries regarding this Privacy Policy or data requests, please contact: <a href="mailto:privacy@kyraxo.com" style="color:#38bdf8;font-weight:bold;">privacy@kyraxo.com</a> or <a href="mailto:support@kyraxo.com" style="color:#38bdf8;font-weight:bold;">support@kyraxo.com</a>.</p>
      </section>
    </main>
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
    </footer>`;
}

function generateTermsPreRenderHtml() {
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="/" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="/" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Home</a>
        <a href="/category/arcade" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="/about" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">About</a>
        <a href="/terms" style="color:#00f2fe;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Terms</a>
        <a href="/contact" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Contact</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:28px auto;padding:0 20px;color:#cbd5e1;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;">
      <h1 style="color:#ffffff;font-size:32px;font-weight:900;margin-bottom:8px;">KYRAXO Terms of Service</h1>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:24px;">Effective: November 2026</p>
      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">1. Agreement to Terms</h2>
        <p>By accessing and playing games on KYRAXO (https://kyraxo.com), you acknowledge and agree to be bound by these Terms of Service. If you do not agree to these terms, please refrain from using the platform.</p>
      </section>
      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">2. Intellectual Property & DMCA Procedure</h2>
        <p>All game titles, trademarks, and associated art assets are the intellectual property of their respective creators and licensors. KYRAXO hosts games under developer distribution agreements, open web licenses, and original productions. For DMCA takedown notices, contact: <a href="mailto:dmca@kyraxo.com" style="color:#38bdf8;font-weight:bold;">dmca@kyraxo.com</a>.</p>
      </section>
      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">3. Acceptable Use Policy</h2>
        <p>Users agree not to scrape, reverse engineer, or deploy automated bots to artificially inflate scores, game sessions, or interfere with digital advertising units.</p>
      </section>
    </main>
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
    </footer>`;
}

function generateAboutPreRenderHtml() {
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="/" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="/" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Home</a>
        <a href="/category/arcade" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="/guides" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Guides</a>
        <a href="/about" style="color:#00f2fe;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">About</a>
        <a href="/privacy" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Privacy</a>
        <a href="/contact" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Contact</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:28px auto;padding:0 20px;color:#cbd5e1;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;">
      <h1 style="color:#ffffff;font-size:32px;font-weight:900;margin-bottom:8px;">About KYRAXO Gaming</h1>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:24px;">Instant Browser Gaming Platform &amp; Editorial Publication for Global Players</p>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Our Mission</h2>
        <p>KYRAXO is a modern browser gaming portal and editorial hub dedicated to delivering instant, frictionless HTML5 and WebGL entertainment across mobile phones, tablets, and desktop computers. We believe players everywhere should be able to jump directly into high-quality games without downloading risky executables, paying subscription fees, or creating forced accounts. Gaming should be accessible to everyone, everywhere, at any moment — and that is exactly what KYRAXO delivers.</p>
        <p>Beyond hosting over 3,200 curated browser titles across 11 genres — including arcade, racing, puzzle, strategy, sports, action, two-player, kids, and multiplayer — our editorial team publishes original strategy guides, mechanics breakdowns, and family safety resources so players of all skill levels can discover, learn, and master new games.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Curated Quality, Sandboxing &amp; Family Safety</h2>
        <p>Every title in our catalog undergoes compatibility, licensing, and safety verification before appearing on KYRAXO. Locally hosted HTML5 games run inside strict sandboxed iframes with Content Security Policy (CSP) protections, zero local file access, and clean keyboard or touch controls optimized for all devices.</p>
        <p>Parents and younger players can browse our dedicated Kids and Puzzle sections, designed for creative drawing, spatial logic, and low-stress learning — free from external chat rooms, age-inappropriate content, or intrusive pop-up advertising. We take child safety seriously and review every game added to these sections individually.</p>
        <p>KYRAXO also publishes a detailed <a href="/privacy" style="color:#38bdf8;">Privacy Policy</a> that explains exactly what data we collect, how it is used, and how players can opt out of personalized advertising — in compliance with GDPR, CCPA, and COPPA frameworks.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Editorial Gaming Guides &amp; Original Content</h2>
        <p>KYRAXO is more than a game library — it is a knowledge platform for browser gamers. Our writers produce in-depth guides covering game mechanics, improvement strategies, genre histories, and hardware recommendations. Whether you are a first-time player trying a puzzle game or a competitive player optimizing a drift racing run, our <a href="/guides" style="color:#38bdf8;">Gaming Guides</a> section has practical, well-researched content to help you improve.</p>
        <p>Each guide is written by experienced gamers and reviewed for accuracy before publication. We cover topics such as <a href="/guides/how-html5-webgl-browser-games-work-without-downloads" style="color:#38bdf8;">how HTML5 browser games work</a>, mastering drifting physics in racing titles, top puzzle logic frameworks, two-player cooperative strategies, and mobile versus PC control adaptations. All content is original and exclusive to KYRAXO.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Global Accessibility &amp; Technology</h2>
        <p>KYRAXO supports 11 languages — including English, Arabic, Spanish, French, Portuguese, German, Turkish, Indonesian, Russian, Italian, and Polish — with full right-to-left (RTL) layout support for Arabic and other RTL scripts. The platform uses lightweight progressive loading so games start instantly even on slower mobile connections, without buffering or long install screens.</p>
        <p>Our responsive design automatically adapts for phone portrait, tablet landscape, and widescreen desktop viewports. Touch controls, gamepad support, and keyboard mappings are optimized per game category to deliver the best experience on any device the player uses.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">What Makes KYRAXO Different</h2>
        <p>Unlike traditional game portals that rely on third-party iframes to unknown external servers, KYRAXO self-hosts the majority of its game library. This means games load faster, remain available even if the original developer's server goes offline, and are served over encrypted HTTPS connections from our own infrastructure.</p>
        <p>We also do not engage in dark-pattern advertising. Ads are clearly labeled, non-intrusive, and subject to Google AdSense's publisher policies. We never deploy redirect traps, fake download buttons, or deceptive overlays. Our commitment is to a clean, honest, and fast gaming environment that players can trust and return to daily.</p>
      </section>

      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Publisher Transparency &amp; Contact</h2>
        <p>KYRAXO is independently operated. We are transparent about our monetization: the platform is supported by Google AdSense display advertising, which allows us to provide all games and editorial content free of charge to every visitor worldwide.</p>
        <p>Have feedback, a game submission, or a copyright inquiry? Reach our editorial and moderation team anytime via our <a href="/contact" style="color:#38bdf8;">Contact page</a> or email <strong>contact@kyraxo.com</strong>. For DMCA and copyright requests, write to <strong>dmca@kyraxo.com</strong>. You can also review our <a href="/privacy" style="color:#38bdf8;">Privacy Policy</a>, <a href="/terms" style="color:#38bdf8;">Terms of Service</a>, and explore all our <a href="/guides" style="color:#38bdf8;">Gaming Guides</a>.</p>
      </section>
    </main>
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
    </footer>`;
}

function generateContactPreRenderHtml() {
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="/" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="/" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Home</a>
        <a href="/category/arcade" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="/about" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">About</a>
        <a href="/privacy" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Privacy</a>
        <a href="/contact" style="color:#00f2fe;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Contact</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:28px auto;padding:0 20px;color:#cbd5e1;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;">
      <h1 style="color:#ffffff;font-size:32px;font-weight:900;margin-bottom:8px;">Contact KYRAXO</h1>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:24px;">Support, Partnerships & Game Submissions</p>
      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Get in Touch</h2>
        <p>We welcome inquiries from players, game developers, and advertising partners:</p>
        <ul style="padding-left:20px;color:#94a3b8;line-height:2;">
          <li>General Inquiries: <a href="mailto:contact@kyraxo.com" style="color:#38bdf8;font-weight:bold;">contact@kyraxo.com</a></li>
          <li>Privacy & Compliance: <a href="mailto:privacy@kyraxo.com" style="color:#38bdf8;font-weight:bold;">privacy@kyraxo.com</a></li>
          <li>Copyright & DMCA: <a href="mailto:dmca@kyraxo.com" style="color:#38bdf8;font-weight:bold;">dmca@kyraxo.com</a></li>
          <li>Technical Support: <a href="mailto:support@kyraxo.com" style="color:#38bdf8;font-weight:bold;">support@kyraxo.com</a></li>
        </ul>
      </section>
    </main>
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
    </footer>`;
}

function generateCookiesPreRenderHtml() {
  return `
    <header style="padding:16px 20px;background:#0d1117;border-bottom:1px solid #21262d;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <a href="/" style="color:#00f2fe;font-weight:900;font-size:20px;text-decoration:none;letter-spacing:1px;">KYRAXO ARCADE</a>
      <nav>
        <a href="/" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Home</a>
        <a href="/category/arcade" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Arcade</a>
        <a href="/privacy" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Privacy</a>
        <a href="/cookies" style="color:#00f2fe;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Cookies</a>
        <a href="/contact" style="color:#94a3b8;margin:0 8px;text-decoration:none;font-weight:bold;font-size:13px;">Contact</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:28px auto;padding:0 20px;color:#cbd5e1;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;">
      <h1 style="color:#ffffff;font-size:32px;font-weight:900;margin-bottom:8px;">KYRAXO Cookie Policy</h1>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:24px;">Transparency & Advertising Consent Controls</p>
      <section style="background:#161b22;border:1px solid #30363d;border-radius:16px;padding:24px;margin-bottom:24px;">
        <h2 style="color:#00f2fe;font-size:20px;margin-top:0;">Cookie Usage & Targeted Ads Opt-Out</h2>
        <p>KYRAXO uses essential storage to remember player language and game progress. Third-party advertising partners, including Google AdSense, use cookies to serve relevant ads. You can manage and opt out of advertising cookies via <a href="https://adssettings.google.com" style="color:#38bdf8;font-weight:bold;">Google Ad Settings</a> or <a href="https://www.aboutads.info/choices/" style="color:#38bdf8;font-weight:bold;">AboutAds WebChoices</a>.</p>
      </section>
    </main>
    <footer style="margin-top:60px;padding:32px 16px;border-top:1px solid #21262d;text-align:center;color:#64748b;font-size:13px;">
      <p>© ${new Date().getFullYear()} KYRAXO Gaming. All games are free to play in modern web browsers.</p>
    </footer>`;
}

export function createProductionServer(options = {}) {
  const rootDir = options.rootDir || ROOT_DIR;
  const distDir = path.join(rootDir, 'dist');
  const publicDir = path.join(rootDir, 'public');

  let gamesCatalog = [];
  let gamesBySlug = new Map();
  let lastGamesMtime = 0;

  let categorySeoMap = {};
  const catSeoCandidates = [
    path.join(rootDir, 'src/data/categorySeo.json'),
    path.join(ROOT_DIR, 'src/data/categorySeo.json'),
  ];
  for (const seoPath of catSeoCandidates) {
    if (fs.existsSync(seoPath)) {
      try {
        categorySeoMap = JSON.parse(fs.readFileSync(seoPath, 'utf-8'));
        break;
      } catch (err) {
        console.warn(`[SEO WARNING] Failed to load categorySeo.json: ${err.message}`);
      }
    }
  }

  let guidesCatalog = [];
  const guidesCandidates = [
    path.join(rootDir, 'src/data/guides.json'),
    path.join(ROOT_DIR, 'src/data/guides.json'),
  ];
  for (const guidesPath of guidesCandidates) {
    if (fs.existsSync(guidesPath)) {
      try {
        guidesCatalog = JSON.parse(fs.readFileSync(guidesPath, 'utf-8'));
        break;
      } catch (err) {
        console.warn(`[SEO WARNING] Failed to load guides.json: ${err.message}`);
      }
    }
  }

  let seoTranslationsData = { locales: {} };
  const seoTransCandidates = [
    path.join(rootDir, 'src/data/seoTranslations.json'),
    path.join(ROOT_DIR, 'src/data/seoTranslations.json'),
  ];
  for (const transPath of seoTransCandidates) {
    if (fs.existsSync(transPath)) {
      try {
        seoTranslationsData = JSON.parse(fs.readFileSync(transPath, 'utf-8'));
        break;
      } catch (err) {
        console.warn(`[SEO WARNING] Failed to load seoTranslations.json: ${err.message}`);
      }
    }
  }

  function getSsrLocale(lang) {
    const locales = (seoTranslationsData && seoTranslationsData.locales) || {};
    return locales[lang] || locales.en || null;
  }

  function refreshGamesCatalog() {
    const gamesPath = path.join(rootDir, 'src/data/games.json');
    try {
      if (fs.existsSync(gamesPath)) {
        const stat = fs.statSync(gamesPath);
        if (stat.mtimeMs !== lastGamesMtime) {
          const raw = fs.readFileSync(gamesPath, 'utf-8');
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            gamesCatalog = parsed;
            gamesBySlug.clear();
            for (const g of parsed) {
              if (g && g.slug) {
                gamesBySlug.set(g.slug, g);
              }
            }
            lastGamesMtime = stat.mtimeMs;
          }
        }
      }
    } catch (err) {
      console.warn(`[CATALOG WARNING] Failed to index games for OG/RSS: ${err.message}`);
    }
  }

  // Initial index load
  refreshGamesCatalog();

  const engine = new ContinuousEngine({
    rootDir,
    autoDiscover: options.autoDiscover !== undefined ? options.autoDiscover : true,
  });
  const authManager = new AuthManager({
    rootDir,
    adminUsername: options.adminUsername,
    adminPassword: options.adminPassword,
    adminPasswordHash: options.adminPasswordHash,
    sessionSecret: options.sessionSecret,
  });
  const apiRouter = new ApiRouter({ engine, authManager, rootDir });

  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const rawPathname = parsedUrl.pathname;
      const pathname = decodeURIComponent(rawPathname);

      // Security check: Immediately reject any directory traversal or null byte attempts
      if (rawPathname.includes('..') || pathname.includes('..') || rawPathname.includes('\0') || pathname.includes('\0')) {
        res.statusCode = 403;
        res.end('Forbidden: Directory traversal attempt detected.');
        return;
      }

      // 1. API Endpoints
      if (pathname.startsWith('/api/')) {
        return await apiRouter.handleRequest(req, res);
      }

      // Explicit ads.txt Handler for Google AdSense & IAB Compliance
      if (pathname === '/ads.txt') {
        const adsCandidates = [
          path.resolve(distDir, 'ads.txt'),
          path.resolve(publicDir, 'ads.txt'),
        ];
        for (const adsFile of adsCandidates) {
          if (fs.existsSync(adsFile)) {
            const content = fs.readFileSync(adsFile, 'utf-8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cache-Control', 'public, max-age=3600');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.end(content);
            return;
          }
        }
      }

      // 2. Games Sandboxes (/games/<slug>/*)
      if (pathname.startsWith('/games/')) {
        // Anti-Bot / Anti-Scraper Protection: Immediately drop automated batch scrapers
        const ua = (req.headers['user-agent'] || '').toLowerCase();
        if (/curl|wget|python|scrapy|httrack|urllib|postman|insomnia|go-http-client|apachebench/i.test(ua)) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Access Denied: Automated scrapers and batch downloaders are strictly prohibited by KYRAXO Security Shield.');
          return;
        }

        const gameSubpath = pathname.replace(/^\/games\/?/, '');
        const gamesCandidates = [
          path.resolve(distDir, 'games'),
          path.resolve(publicDir, 'games'),
        ];

        for (const gamesBase of gamesCandidates) {
          const targetPath = path.resolve(gamesBase, gameSubpath);
          if (targetPath.startsWith(gamesBase) && fs.existsSync(targetPath)) {
            const stat = fs.statSync(targetPath);
            if (stat.isDirectory()) {
              const indexHtml = path.join(targetPath, 'index.html');
              if (fs.existsSync(indexHtml)) {
                return serveStaticFile(indexHtml, res, { isGame: true });
              }
            } else if (stat.isFile()) {
              return serveStaticFile(targetPath, res, { isGame: true });
            }
          }
        }
      }

      // 3. Static Assets from dist/ or public/
      const cleanPath = pathname.replace(/^\/+/, '');
      const candidates = [
        { base: path.resolve(distDir), file: path.resolve(distDir, cleanPath) },
        { base: path.resolve(publicDir), file: path.resolve(publicDir, cleanPath) },
      ];

      for (const { base, file } of candidates) {
        if (cleanPath && file.startsWith(base) && fs.existsSync(file)) {
          const stat = fs.statSync(file);
          if (stat.isFile()) {
            return serveStaticFile(file, res);
          }
        }
      }

      // 3b. Dynamic Gaming RSS & Atom Syndication Feed (/rss.xml & /feed.xml)
      if (pathname === '/rss.xml' || pathname === '/feed.xml') {
        refreshGamesCatalog();
        const topGames = gamesCatalog.slice(0, 100);
        const buildDate = new Date().toUTCString();

        let itemsXml = '';
        for (const g of topGames) {
          const itemTitle = escapeXml(g.title);
          const itemSlug = encodeURIComponent(g.slug);
          const itemUrl = `https://kyraxo.com/game/${itemSlug}`;
          const itemDesc = escapeXml(g.description || `Play ${g.title} online for free on KYRAXO.`);
          const itemCat = escapeXml(g.category || 'Arcade');
          let thumb = g.thumbnail || 'https://kyraxo.com/og-banner.svg';
          if (!thumb.startsWith('http')) {
            thumb = `https://kyraxo.com${thumb.startsWith('/') ? '' : '/'}${thumb}`;
          }

          itemsXml += `
    <item>
      <title>${itemTitle}</title>
      <link>${itemUrl}</link>
      <guid isPermaLink="true">${itemUrl}</guid>
      <description><![CDATA[${itemDesc}]]></description>
      <category>${itemCat}</category>
      <enclosure url="${escapeXml(thumb)}" type="image/jpeg" length="1024" />
      <pubDate>${buildDate}</pubDate>
    </item>`;
        }

        const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>KYRAXO — Play Free Online Browser Games (No Downloads)</title>
    <link>https://kyraxo.com</link>
    <description>Play over 3,200 free online games without downloading on mobile and desktop.</description>
    <language>en-us</language>
    <atom:link href="https://kyraxo.com/rss.xml" rel="self" type="application/rss+xml" />
    <lastBuildDate>${buildDate}</lastBuildDate>${itemsXml}
  </channel>
</rss>`;

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.end(rssXml);
        return;
      }

      const { ssrLang, baseRoute } = parseSsrLangPath(pathname);
      const activeLocaleSeo = getSsrLocale(ssrLang);

      // 4. Server-Side Social OpenGraph / WhatsApp Rich Preview Injection (/game/:slug & /:lang/game/:slug)
      if (baseRoute.startsWith('/game/')) {
        const rawSlug = baseRoute.replace(/^\/game\/?/, '').split('/')[0].split('?')[0];
        let slug = rawSlug;
        try { slug = decodeURIComponent(rawSlug); } catch (_) {}
        refreshGamesCatalog();
        const game = gamesBySlug.get(slug);

        if (!game) {
          const spaIndex = fs.existsSync(path.join(distDir, 'index.html'))
            ? path.join(distDir, 'index.html')
            : path.join(rootDir, 'index.html');
          if (fs.existsSync(spaIndex)) {
            let html = fs.readFileSync(spaIndex, 'utf-8');
            html = html.replace(/<title>.*?<\/title>/i, '<title>Game Not Found — KYRAXO</title>');
            html = stripAdSenseHeadTags(html);
            if (/<meta\s+name=["']robots["'][^>]*>/i.test(html)) {
              html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, nofollow" />');
            } else if (html.includes('</head>')) {
              html = html.replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>');
            }
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(html);
            return;
          }
          res.statusCode = 404;
          res.end('Game Not Found');
          return;
        }

        if (game) {
          const spaIndex = fs.existsSync(path.join(distDir, 'index.html'))
            ? path.join(distDir, 'index.html')
            : path.join(rootDir, 'index.html');

          if (fs.existsSync(spaIndex)) {
            let html = fs.readFileSync(spaIndex, 'utf-8');

            const isAr = ssrLang === 'ar';
            const gameTitle = (isAr ? game.titleAr : game.title) || game.title || 'Play Online Game';
            const rawEnDesc = (game.seoDescription || game.description || `Play ${game.title || gameTitle} free online on KYRAXO without downloading. Instant browser game on PC and mobile.`).replace(/\s+/g, ' ').trim();
            const rawArDesc = (game.seoDescriptionAr || game.descriptionAr || rawEnDesc).replace(/\s+/g, ' ').trim();

            let pageTitle;
            let pageDesc;
            if (isAr) {
              pageTitle = game.seoTitleAr || `${gameTitle} — العب مجاناً اون لاين بدون تحميل | كايراكسو`;
              pageDesc = rawArDesc;
            } else if (ssrLang === 'en') {
              pageTitle = game.seoTitle || `${gameTitle} — Play Free (No Download) | KYRAXO`;
              pageDesc = rawEnDesc;
            } else {
              const titleSuffix = (activeLocaleSeo && activeLocaleSeo.game && activeLocaleSeo.game.titleSuffix) || 'Play Free Online Browser Game';
              const descTpl = (activeLocaleSeo && activeLocaleSeo.game && activeLocaleSeo.game.descFallback) || 'Play {title} free online on KYRAXO.';
              pageTitle = `${gameTitle} — ${titleSuffix} | KYRAXO`;
              pageDesc = `${descTpl.replace('{title}', gameTitle)} ${rawEnDesc}`.slice(0, 160).trim();
            }

            const gameBaseRoute = `/game/${encodeURIComponent(game.slug)}`;
            const canonicalUrl = buildLocalizedUrl(gameBaseRoute, ssrLang);

            let imageUrl = game.thumbnail || 'https://kyraxo.com/og-banner.png';
            if (!imageUrl.startsWith('http')) {
              imageUrl = `https://kyraxo.com${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
            }

            const seoKeywords = Array.isArray(game.searchKeywords) && game.searchKeywords.length > 0
              ? game.searchKeywords.join(', ')
              : undefined;

            html = applyHeadMeta(html, {
              title: pageTitle,
              description: pageDesc,
              keywords: seoKeywords,
              canonicalUrl,
              baseRoute: gameBaseRoute,
              lang: ssrLang,
              ogType: 'game',
              imageUrl,
              imageAlt: gameTitle,
              siteName: isAr ? 'كايراكسو' : 'KYRAXO Games',
            });

            // Inject Google VideoGame, BreadcrumbList, and FAQPage Structured Data Schema Graph
            const faqEntities = [
              {
                "@type": "Question",
                "name": `How do I play ${game.title || gameTitle} online for free?`,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": `You can play ${game.title || gameTitle} instantly on KYRAXO in any web browser without downloading or registering.`
                }
              },
              {
                "@type": "Question",
                "name": `Can I play ${game.title || gameTitle} on mobile (iOS and Android)?`,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": `Yes, ${game.title || gameTitle} runs smoothly on iPhones, iPads, Android smartphones, and desktop web browsers.`
                }
              },
              {
                "@type": "Question",
                "name": `Is ${game.title || gameTitle} unblocked at school or work?`,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": `Yes, KYRAXO uses clean HTTPS and requires no executable files or flash plugins, making it accessible on Chromebooks and school networks.`
                }
              }
            ];

            if (game.benchmarkGame) {
              faqEntities.push({
                "@type": "Question",
                "name": `Is ${game.title || gameTitle} similar to ${game.benchmarkGame}?`,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": `Yes, ${game.title || gameTitle} delivers fast, free browser gameplay mechanics inspired by ${game.benchmarkGame} with no downloads required.`
                }
              });
            }

            const videoGameSchema = {
              "@type": "VideoGame",
              "name": game.title || gameTitle,
              "headline": gameTitle,
              "description": pageDesc,
              "image": imageUrl,
              "url": canonicalUrl,
              "genre": [game.category || 'Arcade'],
              "inLanguage": ssrLang,
              "playMode": game.category === 'two-player' ? 'MultiPlayer' : 'SinglePlayer',
              "applicationCategory": "Game",
              "operatingSystem": "Any, Web Browser, iOS, Android, Windows, macOS",
              "author": {
                "@type": "Organization",
                "name": game.author || 'KYRAXO Studios',
                "url": "https://kyraxo.com"
              },
              "offers": {
                "@type": "Offer",
                "price": "0",
                "priceCurrency": "USD",
                "availability": "https://schema.org/InStock"
              }
            };

            if (typeof game.rating === 'number' && game.rating > 0 && typeof game.ratingCount === 'number' && game.ratingCount > 0) {
              videoGameSchema.aggregateRating = {
                "@type": "AggregateRating",
                "ratingValue": game.rating,
                "ratingCount": game.ratingCount,
                "bestRating": "5",
                "worstRating": "1"
              };
            }

            const catSeoEntry = categorySeoMap[(game.category || 'arcade').toLowerCase()];
            const catLabel = getCatSeoField(catSeoEntry, 'name', ssrLang) || (game.category || 'Arcade');

            const schemaGraph = {
              "@context": "https://schema.org",
              "@graph": [
                videoGameSchema,
                {
                  "@type": "BreadcrumbList",
                  "itemListElement": [
                    {
                      "@type": "ListItem",
                      "position": 1,
                      "name": "Home",
                      "item": buildLocalizedUrl('/', ssrLang)
                    },
                    {
                      "@type": "ListItem",
                      "position": 2,
                      "name": catLabel,
                      "item": buildLocalizedUrl(`/category/${encodeURIComponent((game.category || 'arcade').toLowerCase())}`, ssrLang)
                    },
                    {
                      "@type": "ListItem",
                      "position": 3,
                      "name": gameTitle,
                      "item": canonicalUrl
                    }
                  ]
                },
                {
                  "@type": "FAQPage",
                  "mainEntity": faqEntities
                }
              ]
            };

            const gameJsonLd = `\n    <!-- Google Rich Results Schema Graph (VideoGame + BreadcrumbList + FAQPage) -->\n    <script type="application/ld+json">\n    ${JSON.stringify(schemaGraph, null, 2)}\n    </script>`;

            if (html.includes('</head>')) {
              html = html.replace('</head>', `${gameJsonLd}\n  </head>`);
            }

            // Inject Crawlable Pre-Rendered HTML into #root
            const preRendered = generateGamePreRenderHtml(game, gamesCatalog, ssrLang, activeLocaleSeo, catSeoEntry, guidesCatalog);
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);

            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
            res.end(html);
            return;
          }
        }
      }

      // 4b. Category Social Previews & Crawlable Pre-Rendering (/category/:slug & /:lang/category/:slug)
      if (baseRoute.startsWith('/category/')) {
        const catSlug = baseRoute.replace(/^\/category\/?/, '').split('/')[0].split('?')[0];
        const spaIndex = fs.existsSync(path.join(distDir, 'index.html'))
          ? path.join(distDir, 'index.html')
          : path.join(rootDir, 'index.html');

        if (fs.existsSync(spaIndex)) {
          let html = fs.readFileSync(spaIndex, 'utf-8');
          const catSeoEntry = categorySeoMap[catSlug.toLowerCase()];
          const fallbackName = catSlug.charAt(0).toUpperCase() + catSlug.slice(1);
          const catName = getCatSeoField(catSeoEntry, 'name', ssrLang) || fallbackName;
          const catTitle = getCatSeoField(catSeoEntry, 'title', ssrLang) || `Free Online ${fallbackName} Games — Play Without Downloading | KYRAXO`;
          const catDesc = getCatSeoField(catSeoEntry, 'desc', ssrLang) || `Play the best free online ${fallbackName} browser games on KYRAXO with no downloads required on PC and mobile.`;
          const catKeywords = getCatSeoField(catSeoEntry, 'keywords', ssrLang) || undefined;
          const catBaseRoute = `/category/${encodeURIComponent(catSlug)}`;
          const catUrl = buildLocalizedUrl(catBaseRoute, ssrLang);

          // Refresh and filter catalog first for accurate pagination
          refreshGamesCatalog();
          const gamesInCat = gamesCatalog.filter(g => (g.category || '').toLowerCase() === catSlug.toLowerCase());
          const rawPage = parseInt(parsedUrl.searchParams.get('page') || '1', 10);
          const totalPages = Math.max(1, Math.ceil(gamesInCat.length / 60));
          const safePage = Math.min(Math.max(1, Number.isFinite(rawPage) ? rawPage : 1), totalPages);
          const effectiveTitle = safePage > 1 ? `${catTitle} — Page ${safePage}` : catTitle;
          const effectiveCanonical = safePage > 1 ? `${catUrl}?page=${safePage}` : catUrl;

          html = applyHeadMeta(html, {
            title: effectiveTitle,
            description: catDesc,
            keywords: catKeywords,
            canonicalUrl: effectiveCanonical,
            baseRoute: safePage > 1 ? false : catBaseRoute,
            lang: ssrLang,
          });

          // Inject Category CollectionPage & ItemList Schema Structured Data
          const pageOffset = (safePage - 1) * 60;
          const topInCat = gamesInCat.slice(pageOffset, pageOffset + 10);
          const itemListElements = topInCat.map((g, idx) => ({
            "@type": "ListItem",
            "position": pageOffset + idx + 1,
            "name": ssrLang === 'ar' ? (g.titleAr || g.title) : g.title,
            "url": buildLocalizedUrl(`/game/${encodeURIComponent(g.slug)}`, ssrLang)
          }));

          const catSchema = {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "CollectionPage",
                "name": effectiveTitle,
                "description": catDesc,
                "url": effectiveCanonical,
                "inLanguage": ssrLang
              },
              {
                "@type": "ItemList",
                "name": `${catName}`,
                "numberOfItems": gamesInCat.length,
                "itemListElement": itemListElements
              }
            ]
          };

          const catJsonLd = `\n    <!-- Category ItemList Schema Structured Data -->\n    <script type="application/ld+json">\n    ${JSON.stringify(catSchema, null, 2)}\n    </script>`;
          if (html.includes('</head>')) {
            html = html.replace('</head>', `${catJsonLd}\n  </head>`);
          }

          // Inject Crawlable Pre-Rendered HTML into #root
          const preRendered = generateCategoryPreRenderHtml(catSlug, gamesInCat, catSeoEntry, ssrLang, safePage);
          html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
          res.end(html);
          return;
        }
      }

      // 4c. Default SPA Fallback (Serve dist/index.html or public/index.html with localized SEO Meta & Pre-Render)
      const ext = path.extname(pathname);
      const isFileRequest = ext && ext !== '.html';

      if (!isFileRequest) {
        const spaIndex = fs.existsSync(path.join(distDir, 'index.html'))
          ? path.join(distDir, 'index.html')
          : path.join(rootDir, 'index.html');

        if (fs.existsSync(spaIndex)) {
          let html = fs.readFileSync(spaIndex, 'utf-8');

          if (baseRoute === '/' || baseRoute === '') {
            const homeMeta = (activeLocaleSeo && activeLocaleSeo.home) || {};
            html = applyHeadMeta(html, {
              title: homeMeta.seoTitle || 'KYRAXO — Play Free Online Browser Games (No Downloads) | ألعاب مجانية اون لاين',
              description: homeMeta.seoDesc,
              keywords: homeMeta.keywords,
              canonicalUrl: buildLocalizedUrl('/', ssrLang),
              baseRoute: '/',
              lang: ssrLang,
            });
            refreshGamesCatalog();
            const preRendered = generateHomePreRenderHtml(gamesCatalog, ssrLang, activeLocaleSeo, categorySeoMap);
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/privacy') {
            html = applyHeadMeta(html, {
              title: 'Privacy Policy — KYRAXO | User Data Protection & Google AdSense Disclosures',
              description: 'Comprehensive Privacy Policy for KYRAXO. Learn how we handle cookies, Google AdSense programmatic advertising, analytics, and your rights under GDPR and CCPA.',
              canonicalUrl: 'https://kyraxo.com/privacy',
              baseRoute: false,
            });
            const preRendered = generatePrivacyPreRenderHtml();
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/terms') {
            html = applyHeadMeta(html, {
              title: 'Terms of Service — KYRAXO Gaming',
              canonicalUrl: 'https://kyraxo.com/terms',
              baseRoute: false,
            });
            const preRendered = generateTermsPreRenderHtml();
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/about') {
            const aboutMeta = (activeLocaleSeo && activeLocaleSeo.about) || {};
            html = applyHeadMeta(html, {
              title: aboutMeta.seoTitle || 'About Us — KYRAXO Mission & Team',
              description: aboutMeta.seoDesc,
              canonicalUrl: buildLocalizedUrl('/about', ssrLang),
              baseRoute: '/about',
              lang: ssrLang,
            });
            const preRendered = generateAboutPreRenderHtml();
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/contact') {
            html = applyHeadMeta(html, {
              title: 'Contact Us — KYRAXO Platform Support',
              canonicalUrl: 'https://kyraxo.com/contact',
              baseRoute: false,
            });
            const preRendered = generateContactPreRenderHtml();
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/categories') {
            const hubMeta = (activeLocaleSeo && activeLocaleSeo.categoriesHub) || {};
            html = applyHeadMeta(html, {
              title: hubMeta.seoTitle || 'All Free Online Game Categories — Car, Puzzle, 2 Player & Kids Games | KYRAXO',
              description: hubMeta.seoDesc || 'Browse all free online game categories on KYRAXO with no downloads: car games, puzzle, action shooting, 2 player, multiplayer, sports, and games for kids.',
              canonicalUrl: buildLocalizedUrl('/categories', ssrLang),
              baseRoute: '/categories',
              lang: ssrLang,
            });
            refreshGamesCatalog();
            const preRendered = generateCategoriesPreRenderHtml(gamesCatalog, ssrLang, activeLocaleSeo, categorySeoMap);
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/trending') {
            const trendMeta = (activeLocaleSeo && activeLocaleSeo.trending) || {};
            const trendingDesc = trendMeta.seoDesc || 'Discover trending games and the most played free online browser games on KYRAXO with no downloads required on desktop and mobile.';
            html = applyHeadMeta(html, {
              title: trendMeta.seoTitle || 'Trending Games — Most Played Free Online Browser Games | KYRAXO',
              description: trendingDesc,
              canonicalUrl: buildLocalizedUrl('/trending', ssrLang),
              baseRoute: '/trending',
              lang: ssrLang,
            });
            refreshGamesCatalog();
            const trendingList = gamesCatalog.filter(g => g && g.trending);
            const preRendered = generateCollectionPreRenderHtml(
              trendMeta.h1 || 'Trending Free Online Browser Games',
              trendingDesc,
              trendingList,
              ssrLang,
              '/trending'
            );
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/popular') {
            const popMeta = (activeLocaleSeo && activeLocaleSeo.popular) || {};
            const popularDesc = popMeta.seoDesc || 'Play the most popular games and best free online games on KYRAXO with no downloads. Top-rated car, puzzle, sports, and strategy browser games.';
            html = applyHeadMeta(html, {
              title: popMeta.seoTitle || 'Most Popular Games — Best Free Online Games to Play (No Downloads) | KYRAXO',
              description: popularDesc,
              canonicalUrl: buildLocalizedUrl('/popular', ssrLang),
              baseRoute: '/popular',
              lang: ssrLang,
            });
            refreshGamesCatalog();
            const popularList = [...gamesCatalog].sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0)).slice(0, 48);
            const preRendered = generateCollectionPreRenderHtml(
              popMeta.h1 || 'Most Popular Free Online Games',
              popularDesc,
              popularList,
              ssrLang,
              '/popular'
            );
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute === '/guides') {
            html = applyHeadMeta(html, {
              title: 'Browser Gaming Guides, Strategy & Safety Resources | KYRAXO',
              description: 'Read original strategy guides, HTML5 & WebGL explainers, and family safety resources written by the KYRAXO Editorial Team.',
              canonicalUrl: buildLocalizedUrl('/guides', ssrLang),
              baseRoute: '/guides',
              lang: ssrLang,
            });
            const preRendered = generateGuidesIndexPreRenderHtml(guidesCatalog, ssrLang);
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else if (baseRoute.startsWith('/guides/')) {
            const guideSlug = baseRoute.replace(/^\/guides\/?/, '').split('/')[0].split('?')[0];
            const guide = guidesCatalog.find(g => g.slug === guideSlug);
            if (guide) {
              html = applyHeadMeta(html, {
                title: `${guide.title} | KYRAXO`,
                description: guide.excerpt,
                canonicalUrl: buildLocalizedUrl(`/guides/${encodeURIComponent(guide.slug)}`, ssrLang),
                baseRoute: `/guides/${encodeURIComponent(guide.slug)}`,
                lang: ssrLang,
              });
              const preRendered = generateGuideDetailPreRenderHtml(guide, guidesCatalog, ssrLang);
              html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
            } else {
              html = stripAdSenseHeadTags(html);
              html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, follow" />');
            }
          } else if (baseRoute === '/search' || baseRoute === '/favorites' || baseRoute.startsWith('/admin') || baseRoute.startsWith('/owner') || baseRoute.startsWith('/inbox')) {
            html = stripAdSenseHeadTags(html);
            html = injectCanonical(html, `https://kyraxo.com${baseRoute}`);
            html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, follow" />');
          } else if (baseRoute === '/cookies') {
            html = applyHeadMeta(html, {
              title: 'Cookie Policy & Ad Preferences — KYRAXO',
              canonicalUrl: 'https://kyraxo.com/cookies',
              baseRoute: false,
            });
            const preRendered = generateCookiesPreRenderHtml();
            html = html.replace('<div id="root"></div>', `<div id="root">${preRendered}</div>`);
          } else {
            const canonicalUrl = `https://kyraxo.com${pathname}`;
            html = injectCanonical(html, canonicalUrl);
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
          res.end(html);
          return;
        }
      }

      res.statusCode = 404;
      res.end('Not Found');
    } catch (err) {
      console.error(`❌ [SERVER ERROR] ${err.message}`);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });

  function serveStaticFile(filePath, res, opts = {}) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Security isolation headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const isGameAsset = opts.isGame || filePath.includes('/games/') || filePath.includes('\\games\\');

    if (isGameAsset) {
      // Multilayer Game Shield: Anti-Framing & Anti-Hotlinking Headers
      res.setHeader('Content-Security-Policy', "frame-ancestors 'self' https://kyraxo.com https://*.kyraxo.com http://localhost:*");
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

      // Inject Game Shield into HTML files
      if (ext === '.html') {
        try {
          let html = fs.readFileSync(filePath, 'utf-8');
          if (!html.includes('id="kyraxo-shield"')) {
            const shieldScript = `<script id="kyraxo-shield">
(function(){
  'use strict';
  // 1. DOMAIN LOCK: Strictly prohibit running on any external domain or filesystem
  var allowed=['kyraxo.com','www.kyraxo.com','localhost','127.0.0.1'];
  var cur=window.location.hostname.toLowerCase();
  var ok=false;
  for(var i=0;i<allowed.length;i++){
    if(cur===allowed[i]||cur.endsWith('.'+allowed[i])){ok=true;break;}
  }
  if(!ok){
    document.documentElement.innerHTML='<div style="background:#090b10;color:#00f2fe;font-family:sans-serif;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;"><h2>🛡️ KYRAXO GAME SHIELD</h2><p style="color:#94a3b8;max-width:480px;line-height:1.6;">This game is protected under proprietary license and configured exclusively for KYRAXO Arcade. Unauthorized distribution or domain cloning is blocked.</p><a href="https://kyraxo.com" style="color:#090b10;background:#00f2fe;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:bold;margin-top:16px;">Play on KYRAXO.com</a></div>';
    setTimeout(function(){window.location.href='https://kyraxo.com';},2200);
    throw new Error('KYRAXO Shield: Execution blocked on unauthorized domain.');
  }

  // 2. IFRAME PARENT CHECK (Anti-Theft Iframe Guard)
  try{
    if(window.top!==window.self){
      var topHost='';
      try{topHost=window.top.location.hostname.toLowerCase();}catch(e){window.top.location.href='https://kyraxo.com';return;}
      var isTopOk=false;
      for(var j=0;j<allowed.length;j++){
        if(topHost===allowed[j]||topHost.endsWith('.'+allowed[j])){isTopOk=true;break;}
      }
      if(!isTopOk){window.top.location.href='https://kyraxo.com';return;}
    }
  }catch(err){}

  // 3. RIGHT-CLICK & CONTEXT MENU PREVENTION
  document.addEventListener('contextmenu',function(e){e.preventDefault();return false;},false);

  // 4. DEVTOOLS SHORTCUT BLOCKER
  document.addEventListener('keydown',function(e){
    if(e.keyCode===123||e.key==='F12'){e.preventDefault();return false;}
    if(e.ctrlKey&&e.shiftKey&&(e.keyCode===73||e.keyCode===74||e.keyCode===67||e.key==='I'||e.key==='J'||e.key==='C')){e.preventDefault();return false;}
    if(e.ctrlKey&&(e.keyCode===85||e.key==='u'||e.key==='U')){e.preventDefault();return false;}
    if(e.ctrlKey&&(e.keyCode===83||e.key==='s'||e.key==='S')){e.preventDefault();return false;}
  },false);

  // 5. CONSOLE SHIELD & LEGAL COPYRIGHT NOTICE
  try{
    console.log('%c🛡️ KYRAXO GAME SHIELD ACTIVE','color:#00f2fe;font-size:14px;font-weight:bold;background:#090b10;padding:4px 8px;border-radius:4px;');
    console.log('%cAll assets and code on kyraxo.com are protected by intellectual property laws. Reverse engineering, redistribution, or framing without explicit authorization is strictly prohibited.','color:#ffaa00;font-size:10px;');
  }catch(e){}
})();
</script>`;
            if (html.includes('</head>')) {
              html = html.replace('</head>', `${shieldScript}\n</head>`);
            } else if (html.includes('</body>')) {
              html = html.replace('</body>', `${shieldScript}\n</body>`);
            } else {
              html = `${shieldScript}\n${html}`;
            }
          }
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          res.setHeader('Content-Length', Buffer.byteLength(html));
          res.end(html);
          return;
        } catch (err) {
          console.error(`[SHIELD ERROR] ${err.message}`);
        }
      }
    }

    if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (filePath.includes('assets') || filePath.includes('thumbnails') || ext === '.woff2' || ext === '.svg' || ext === '.png' || ext === '.jpg' || ext === '.webp') {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }

  return { server, engine, authManager, apiRouter };
}

// Direct CLI start
if (process.argv[1] && (process.argv[1].endsWith('server/index.js') || process.argv[1].endsWith('server\\index.js'))) {
  const { server, engine } = createProductionServer();

  function startListening(port) {
    server.listen(port, HOST, () => {
      console.log(`\n====================================================================`);
      console.log(`🕹️  GLOBAL ARCADE — PRODUCTION SERVER ONLINE`);
      console.log(`🌐  Public Site:       http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${port}/`);
      console.log(`🛡️  Admin Dashboard:   http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${port}/admin`);
      console.log(`🩺  Health Check:      http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${port}/api/health`);
      console.log(`⚙️  Background Engine: RUNNING (Continuous Autonomous Discovery)`);
      console.log(`====================================================================\n`);

      // Start continuous engine
      engine.start();
    });
  }

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && !process.env.PORT && PORT === 3000) {
      console.warn(`⚠️ [SERVER] Port 3000 is occupied by another process. Falling back to port 3001...`);
      startListening(3001);
    } else {
      console.error(`❌ [SERVER ERROR] ${err.message}`);
      process.exit(1);
    }
  });

  startListening(PORT);

  const handleShutdown = async (signal) => {
    console.log(`\n🛑 Received ${signal}. Gracefully stopping server and engine...`);
    await engine.stop();
    server.close(() => {
      console.log('✅ Server stopped cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
}
