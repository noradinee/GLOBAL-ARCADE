import React, { useState } from 'react';
import {
  Globe2,
  FileCode2,
  Rocket,
  RefreshCw,
  DollarSign,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface SeoMonetizationTabProps {
  seoStatus: any;
  botActivity?: {
    date?: string;
    todayCrawls?: number;
    recentPaths?: Array<{ path: string; ua: string; at: string }>;
  };
  onRegenerateSitemap: () => Promise<void>;
  onBroadcastIndexNow: () => Promise<void>;
  actionLoading: string | null;
  lastActionOutput: string | null;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English (Root /)',
  ar: 'العربية (/ar)',
  fr: 'Français (/fr)',
  es: 'Español (/es)',
  pt: 'Português (/pt)',
  de: 'Deutsch (/de)',
  tr: 'Türkçe (/tr)',
  id: 'Indonesia (/id)',
  ru: 'Русский (/ru)',
  it: 'Italiano (/it)',
  pl: 'Polski (/pl)',
};

export const SeoMonetizationTab: React.FC<SeoMonetizationTabProps> = ({
  seoStatus,
  botActivity,
  onRegenerateSitemap,
  onBroadcastIndexNow,
  actionLoading,
  lastActionOutput,
}) => {
  const [showRobots, setShowRobots] = useState(false);
  const sitemap = seoStatus?.sitemap || {};
  const robots = seoStatus?.robots || {};
  const adsTxt = seoStatus?.adsTxt || {};
  const langs: string[] = seoStatus?.languages || Object.keys(LANGUAGE_LABELS);

  const formatBytes = (b: number) => {
    if (!b) return '0 B';
    if (b > 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    return `${(b / 1024).toFixed(1)} KB`;
  };

  return (
    <div className="space-y-6">
      {/* Sitemap & IndexNow Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <FileCode2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold text-white">خريطة الموقع (sitemap.xml)</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {sitemap.exists ? 'نشط' : 'مفقود'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="bg-dark-950 border border-dark-800 rounded-xl p-3">
              <div className="text-slate-400">عدد الروابط</div>
              <div className="text-lg font-black text-white mt-0.5">
                {(sitemap.urlCount || 0).toLocaleString()}
              </div>
            </div>
            <div className="bg-dark-950 border border-dark-800 rounded-xl p-3">
              <div className="text-slate-400">الحجم</div>
              <div className="text-lg font-black text-white mt-0.5">
                {formatBytes(sitemap.sizeBytes || 0)}
              </div>
            </div>
            <div className="bg-dark-950 border border-dark-800 rounded-xl p-3">
              <div className="text-slate-400">آخر تحديث</div>
              <div className="text-xs font-bold text-slate-200 mt-1.5">
                {sitemap.updatedAt ? new Date(sitemap.updatedAt).toLocaleDateString() : '—'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={onRegenerateSitemap}
              disabled={actionLoading !== null}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${actionLoading === 'sitemap' ? 'animate-spin' : ''}`} />
              إعادة توليد Sitemap الآن
            </button>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-dark-750 text-slate-200 border border-dark-700 transition"
            >
              فتح sitemap.xml
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-5 h-5 text-cyan-400" />
              <h3 className="text-base font-bold text-white">IndexNow & فهرسة فورية</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              Bing · Yandex · Seznam
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            إرسال فوري لأهم الروابط والألعاب المحدّثة إلى محركات البحث الداعمة لبروتوكول IndexNow لتسريع الزحف والفهرسة بعد أي تعديل.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onBroadcastIndexNow}
              disabled={actionLoading !== null}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition disabled:opacity-50"
            >
              <Rocket className="w-3.5 h-3.5" />
              {actionLoading === 'indexnow' ? 'جاري الإرسال...' : 'إرسال دفعة IndexNow الآن'}
            </button>
            <a
              href="https://search.google.com/u/1/search-console?resource_id=https%3A%2F%2Fkyraxo.com%2F"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-dark-750 text-slate-200 border border-dark-700 transition"
            >
              فتح Google Search Console
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {lastActionOutput && (
            <pre className="text-[11px] bg-dark-950 border border-dark-800 rounded-xl p-3 text-emerald-300 overflow-x-auto whitespace-pre-wrap">
              {lastActionOutput}
            </pre>
          )}
        </div>
      </div>

      {/* 11 Languages Coverage Hub */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-emerald-400" />
            <span>بوابات اللغات الـ 11 (Keyword Planner + Hreflang)</span>
          </h3>
          <span className="text-xs text-slate-400">كل رابط يفتح النسخة الحية</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {langs.map((lang) => {
            const href = lang === 'en' ? '/' : `/${lang}`;
            return (
              <a
                key={lang}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800 hover:border-primary-500/40 transition text-xs"
              >
                <span className="font-semibold text-slate-200">
                  {LANGUAGE_LABELS[lang] || lang.toUpperCase()}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              </a>
            );
          })}
        </div>
      </div>

      {/* Robots.txt & Ads.txt Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>ملف robots.txt وميزانية الزحف</span>
            </h3>
            {robots.disallowsSearch ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Disallow: /search مفعّل
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                تحقق من /search
              </span>
            )}
          </div>
          <button
            onClick={() => setShowRobots((v) => !v)}
            className="text-xs text-primary-400 hover:underline"
          >
            {showRobots ? 'إخفاء محتوى robots.txt' : 'معاينة محتوى robots.txt'}
          </button>
          {showRobots && (
            <pre className="text-[11px] bg-dark-950 border border-dark-800 rounded-xl p-3 text-slate-300 max-h-56 overflow-y-auto whitespace-pre-wrap">
              {robots.content || '—'}
            </pre>
          )}
        </div>

        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>Google AdSense & ads.txt</span>
            </h3>
            <span
              className={`text-[11px] font-bold ${
                adsTxt.hasPublisherId ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {adsTxt.hasPublisherId ? 'pub-1216297804150458 ✓' : 'Publisher ID missing'}
            </span>
          </div>
          <pre className="text-[11px] bg-dark-950 border border-dark-800 rounded-xl p-3 text-slate-300 overflow-x-auto whitespace-pre-wrap">
            {adsTxt.preview || '—'}
          </pre>
        </div>
      </div>

      {/* Live Search Engine Bot Activity (Filtered out of Human Analytics) */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Rocket className="w-4 h-4 text-cyan-400" />
            <span>زحف محركات البحث اليوم (Bots — مفصولة عن إحصائيات البشر)</span>
          </h3>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            {botActivity?.todayCrawls ?? 0} زحف اليوم
          </span>
        </div>
        {botActivity?.recentPaths && botActivity.recentPaths.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
            {botActivity.recentPaths.slice(0, 12).map((b, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 bg-dark-950 border border-dark-800 rounded-xl px-3 py-2 text-[11px]"
              >
                <span className="text-slate-200 font-mono truncate">{b.path}</span>
                <span className="text-slate-500 truncate max-w-[140px]">{b.ua}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            لا توجد زيارات زواحف مسجلة منذ آخر إعادة تشغيل للسيرفر.
          </p>
        )}
      </div>
    </div>
  );
};
