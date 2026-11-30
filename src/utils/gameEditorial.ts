import type { Game } from '../types/game';

export interface GameEditorialContent {
  overview: string;
  tips: string[];
  guideSlug: string;
  guideTitle: string;
}

const GENRE_PROFILES: Record<
  string,
  {
    overviewEn: (title: string) => string;
    overviewAr: (title: string) => string;
    tipsEn: string[];
    tipsAr: string[];
    guideSlug: string;
    guideTitleEn: string;
    guideTitleAr: string;
  }
> = {
  racing: {
    overviewEn: (title) =>
      `${title} brings responsive browser-based driving mechanics to both desktop keyboards and mobile touchscreens. Because HTML5 racers rely on momentum and clean cornering lines, smooth steering adjustments outperform abrupt turns—especially when weaving through highway traffic or holding speed through tight hairpins.`,
    overviewAr: (title) =>
      `تقدّم لعبة ${title} تجربة قيادة سريعة ومباشرة في المتصفح على الحاسوب والهاتف. تعتمد ألعاب السباق الحديثة على التوازن بين السرعة وخطوط المنعطفات، حيث يمنحك التوجيه المتدرج تحكماً أفضل بكثير من الالتفاف المفاجئ أثناء تجاوز السيارات.`,
    tipsEn: [
      'Use quick rhythmic steering taps on keyboard racers to hold smooth curves without losing top speed.',
      'Enter turns from the outside edge and clip the inside apex to carry higher exit velocity.',
      'Keep your eyes focused ahead of your bumper to spot braking traffic and lane merges early.',
    ],
    tipsAr: [
      'اضغط أزرار التوجيه بشكل متقطع وإيقاعي للحفاظ على استقرار السيارة في المنعطفات.',
      'ادخل المنعطف من الجهة الخارجية ثم اقترب من الحافة الداخلية للحفاظ على أعلى سرعة.',
      'راقب حركة المرور في الثلث العلوي من الشاشة لتجنب التصادم المفاجئ.',
    ],
    guideSlug: 'mastering-browser-racing-games-drifting-physics-guide',
    guideTitleEn: 'Mastering Browser Racing Games: Drifting & Speed Guide',
    guideTitleAr: 'احتراف ألعاب سباق السيارات في المتصفح',
  },
  puzzle: {
    overviewEn: (title) =>
      `${title} challenges spatial awareness, pattern recognition, and forward planning right inside your browser. Unlike twitch arcade games, logic and block-placement puzzles reward taking a extra second to scan upcoming pieces or chain reactions before locking in your move.`,
    overviewAr: (title) =>
      `تختبر لعبة ${title} مهارات التركيز والتفكير المكاني والتخطيط المسبق مباشرة عبر المتصفح. تمنحك ألعاب الألغاز أفضلية كبيرة عند قراءة القطع القادمة والتفكير في التفاعلات المتسلسلة قبل اتخاذ الخطوة التالية.`,
    tipsEn: [
      'Scan all upcoming pieces or colors before placing an easy move so you do not block large spaces.',
      'Keep the center of the board open rather than creating isolated single-tile gaps.',
      'Look for chain-reaction combos that clear multiple rows or clusters in one turn.',
    ],
    tipsAr: [
      'راجع جميع القطع المتاحة قبل وضع أي قطعة صغيرة حتى لا تغلق المساحات الواسعة.',
      'حافظ على وسط اللوحة مفتوحاً قدر الإمكان وتجنب ترك خانات فردية معزولة.',
      'ابحث عن الحركات التي تصنع تفاعلاً متسلسلاً لتصفية عدة صفوف دفعة واحدة.',
    ],
    guideSlug: 'best-puzzle-brain-games-for-daily-focus-and-logic',
    guideTitleEn: 'Best Browser Puzzle & Logic Games for Daily Focus',
    guideTitleAr: 'أفضل ألعاب الذكاء والألغاز لتنشيط التركيز',
  },
  'two-player': {
    overviewEn: (title) =>
      `${title} is built for instant local head-to-head play on a single screen—no accounts, matchmaking queues, or extra downloads required. Whether sharing a keyboard with WASD and Arrow keys or passing a tablet in turn-based duels, every match starts in seconds.`,
    overviewAr: (title) =>
      `صُممت لعبة ${title} للمنافسة المحلية المباشرة بين لاعبين على نفس الجهاز بدون حسابات أو تحميل. سواء عبر تقسيم لوحة المفاتيح أو اللعب بالتناوب على الشاشة اللمسية، تبدأ الجولة خلال ثوانٍ.`,
    tipsEn: [
      'Agree on keyboard zones (WASD vs. Arrow keys) and keep palms clear of the laptop trackpad.',
      'In turn-based board games, prioritize center control and corner stability over early captures.',
      'Play best-of-three or best-of-five sets to balance out first-move advantage.',
    ],
    tipsAr: [
      'وزّع أزرار اللعب بوضوح (WASD للاعب الأول والأسهم للثاني) وتجنب لمس لوحة التتبع.',
      'في الألعاب اللوحية ركّز على السيطرة على المركز والزوايا قبل مطاردة القطع.',
      'اعتمد نظام الأفضل من 3 أو 5 جولات لضمان منافسة عادلة بين اللاعبين.',
    ],
    guideSlug: 'ultimate-guide-to-two-player-browser-games-same-device',
    guideTitleEn: 'Complete Guide to 2-Player Browser Games on One Screen',
    guideTitleAr: 'الدليل الشامل لألعاب الشخصين على نفس الجهاز',
  },
  kids: {
    overviewEn: (title) =>
      `${title} offers family-friendly, sandboxed browser play designed for intuitive controls and creative engagement. Running directly inside KYRAXO without installers or external chat rooms, it provides a safe and accessible way for younger players to explore art, colors, and gentle problem-solving.`,
    overviewAr: (title) =>
      `توفر لعبة ${title} تجربة لعب آمنة ومناسبة للعائلة والأطفال داخل المتصفح مباشرة بدون تثبيت أو غرف دردشة خارجية، مما يساعد على تنمية الإبداع والمهارات الحركية والذهنية بأسلوب ممتع.`,
    tipsEn: [
      'Use Fullscreen mode on tablets or phones so younger players have larger tap targets.',
      'Try level-based or creative coloring modes for calm, structured play sessions.',
      'Save favorite family titles using the bookmark button for quick access later.',
    ],
    tipsAr: [
      'فعّل وضع ملء الشاشة على الهاتف أو التابلت لتكبير أزرار اللمس للأطفال.',
      'ابدأ بالمراحل البسيطة أو أوضاع التلوين الإبداعي لبناء الثقة والمتعة.',
      'احفظ الألعاب المفضلة في قائمة المفضلة للوصول السريع لاحقاً.',
    ],
    guideSlug: 'safe-online-games-for-kids-parents-guide',
    guideTitleEn: "Safe Online Games for Kids: A Parent's Guide",
    guideTitleAr: 'دليل الآباء لاختيار ألعاب مجانية آمنة للأطفال',
  },
  strategy: {
    overviewEn: (title) =>
      `${title} rewards tactical positioning, resource management, and long-term planning. Instead of spending coins or actions reactively, build cohesive defenses or unit synergies around natural chokepoints to handle escalating late-game waves.`,
    overviewAr: (title) =>
      `تعتمد لعبة ${title} على التخطيط التكتيكي وإدارة الموارد وتوزيع الوحدات بذكاء. بدلاً من الإنفاق العشوائي، ركّز على بناء دفاعات متكاملة في نقاط الاختناق لمواجهة الموجات المتقدمة.`,
    tipsEn: [
      'Place area-damage or slowing units at sharp turns where targets stay in range longer.',
      'Upgrade core defenses to higher tiers before spreading weak level-1 units across the map.',
      'Pair crowd-control effects with high single-target damage for boss encounters.',
    ],
    tipsAr: [
      'ضع الأبراج أو الوحدات ذات الضرر الجماعي عند المنعطفات الحادة لزيادة مدة الاستهداف.',
      'طوّر وحداتك الأساسية لمستويات أعلى بدلاً من نشر وحدات ضعيفة في كل مكان.',
      'ادمج قدرات التبطيء مع وحدات الضرر العالي لهزيمة الزعماء بسرعة.',
    ],
    guideSlug: 'strategy-and-tower-defense-tactics-for-beginners',
    guideTitleEn: 'Tower Defense & Strategy Tactics for Beginners',
    guideTitleAr: 'تكتيكات ألعاب الاستراتيجية والدفاع عن الأبراج',
  },
  sports: {
    overviewEn: (title) =>
      `${title} captures quick-session sports competition using intuitive timing bars and flick mechanics. Consistent release angles and controlled 75–85% power shots produce far higher scoring percentages than rushing max-power strikes.`,
    overviewAr: (title) =>
      `تقدّم لعبة ${title} منافسات رياضية سريعة في المتصفح عبر أشرطة التوقيت أو السحب الدقيق. الاعتماد على زوايا ثابتة وقوة تسديد متوازنة (75–85%) يمنحك دقة أعلى بكثير من القوة المفرطة.`,
    tipsEn: [
      'Aim for controlled 80% power rather than maxing out the meter on every shot.',
      'Watch defender or goalkeeper leans before committing to your target corner.',
      'Keep touch or mouse swipes smooth and repeatable for consistent trajectory arcs.',
    ],
    tipsAr: [
      'استهدف قوة تسديد متوازنة حول 80% لضمان الدقة بدلاً من القوة القصوى العشوائية.',
      'راقب حركة الحارس أو المدافع قبل تحديد زاوية التسديد النهائية.',
      'حافظ على حركة سحب سلسة ومتناسقة بالماوس أو اللمس لضبط المسار.',
    ],
    guideSlug: 'sports-games-timing-and-accuracy-tips-for-browser-play',
    guideTitleEn: 'Browser Sports Games Guide: Timing & Accuracy Tips',
    guideTitleAr: 'دليل ألعاب الرياضة في المتصفح: التوقيت والدقة',
  },
  multiplayer: {
    overviewEn: (title) =>
      `${title} drops you straight into fast-paced arena or territory competition where positioning and risk control decide survival. Playing patiently around map edges during the opening minute builds the momentum needed for mid-game clashes.`,
    overviewAr: (title) =>
      `تدخلك لعبة ${title} مباشرة في منافسات حلبة وسيطرة سريعة حيث يحدد التمركز وإدارة المخاطر فرص البقاء. اللعب الهادئ على أطراف الخريطة في الدقيقة الأولى يمنحك أفضلية كبيرة لاحقاً.`,
    tipsEn: [
      'Stay near outer borders early on to protect your flank while gathering upgrades.',
      'Keep territory loops compact whenever rivals are visible nearby.',
      'Retreat to safe zones immediately after scoring a big pickup or elimination.',
    ],
    tipsAr: [
      'تحرّك قرب أطراف الخريطة في البداية لحماية ظهرك أثناء جمع الموارد.',
      'اجعل مسارات السيطرة قصيرة وسريعة عند اقتراب المنافسين.',
      'تراجع إلى منطقتك الآمنة فوراً بعد تحقيق أي مكسب كبير.',
    ],
    guideSlug: 'multiplayer-io-games-survival-and-territory-control',
    guideTitleEn: 'Territory & Arena .io Games: Survival Guide',
    guideTitleAr: 'أسرار ألعاب الحلبة والسيطرة على المساحات',
  },
  action: {
    overviewEn: (title) =>
      `${title} tests reaction speed, rhythm, and spatial awareness across escalating action stages. Mastering small micro-movements and learning enemy attack patterns allows you to survive longer and stack higher score multipliers.`,
    overviewAr: (title) =>
      `تختبر لعبة ${title} سرعة رد الفعل والإيقاع والانتباه البصري عبر مراحل متصاعدة التحدي. إتقان الحركات الدقيقة وقراءة أنماط الخصوم يساعدك على البقاء لفترة أطول ومضاعفة النقاط.`,
    tipsEn: [
      'Use small, controlled micro-dodges rather than sweeping across the entire screen.',
      'Prioritize staying alive over risky bonus pickups when hazards get dense.',
      'Listen for audio cues and steady jump/fire rhythms in fast sequences.',
    ],
    tipsAr: [
      'استخدم حركات تفادي صغيرة ودقيقة بدلاً من التحرك العشوائي عبر الشاشة.',
      'اجعل البقاء أولوية على جمع النقاط الخطرة عند اشتداد الهجمات.',
      'اعتمد على الإيقاع المنتظم في القفز أو الإطلاق لتجاوز المراحل السريعة.',
    ],
    guideSlug: 'action-and-arcade-reflex-training-high-score-habits',
    guideTitleEn: 'How to Break High Scores in Action & Arcade Games',
    guideTitleAr: 'كيف تحطم الأرقام القياسية في ألعاب الأكشن والأركيد',
  },
};

const DEFAULT_PROFILE = {
  overviewEn: (title: string, category: string) =>
    `${title} is part of KYRAXO's curated ${category} collection, built with HTML5 and WebGL standards for instant play on desktop browsers, tablets, and smartphones. With zero downloads or account barriers, you can jump straight into gameplay, refine your timing over repeated runs, and save personal high scores locally.`,
  overviewAr: (title: string, category: string) =>
    `تندرج لعبة ${title} ضمن مجموعة ألعاب ${category} المختارة على منصة كايراكسو، وتعمل بتقنيات HTML5 و WebGL مباشرة في المتصفح على الحاسوب والهاتف بدون تحميل أو تسجيل، مع حفظ أفضل نتائجك محلياً.`,
  tipsEn: [
    'Use Theatre or Fullscreen mode inside the player toolbar for an unobstructed view.',
    'Take the first round to learn core physics, hitboxes, and scoring multipliers.',
    'Bookmark games you enjoy so you can return quickly from your Favorites shelf.',
  ],
  tipsAr: [
    'استخدم وضع المسرح أو ملء الشاشة من شريط المشغل للحصول على رؤية أوضح.',
    'استغل الجولة الأولى لفهم فيزياء اللعبة ونظام مضاعفة النقاط.',
    'أضف اللعبة إلى المفضلة للوصول إليها بسرعة في زياراتك القادمة.',
  ],
  guideSlug: 'how-html5-webgl-browser-games-work-without-downloads',
  guideTitleEn: 'How HTML5 & WebGL Browser Games Run Without Downloads',
  guideTitleAr: 'كيف تعمل ألعاب المتصفح الحديثة بدون تحميل',
};

export function getGameEditorialContent(game: Game, lang: string, categoryName: string): GameEditorialContent {
  const isAr = lang === 'ar';
  const title = (isAr ? game.titleAr : game.title) || game.title;
  const catKey = (game.category || 'arcade').toLowerCase();
  const profile = GENRE_PROFILES[catKey];

  if (!profile) {
    return {
      overview: isAr
        ? DEFAULT_PROFILE.overviewAr(title, categoryName)
        : DEFAULT_PROFILE.overviewEn(title, categoryName),
      tips: isAr ? DEFAULT_PROFILE.tipsAr : DEFAULT_PROFILE.tipsEn,
      guideSlug: DEFAULT_PROFILE.guideSlug,
      guideTitle: isAr ? DEFAULT_PROFILE.guideTitleAr : DEFAULT_PROFILE.guideTitleEn,
    };
  }

  return {
    overview: isAr ? profile.overviewAr(title) : profile.overviewEn(title),
    tips: isAr ? profile.tipsAr : profile.tipsEn,
    guideSlug: profile.guideSlug,
    guideTitle: isAr ? profile.guideTitleAr : profile.guideTitleEn,
  };
}
