import React from 'react';
import {
  Gamepad2,
  Eye,
  Play,
  Globe2,
  Search,
  DollarSign,
  BarChart3,
  Cpu,
  Mail,
  ExternalLink,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Server,
  Rocket,
  ShieldCheck,
} from 'lucide-react';
import { EngineStatus, TrafficAnalyticsData } from '../../services/adminService';

interface SiteExecutiveOverviewTabProps {
  seoStatus: any;
  traffic: TrafficAnalyticsData | null;
  engineStatus: EngineStatus | null;
  contactCount: number;
  pendingDecisionsCount: number;
  onNavigateTab: (tab: string) => void;
  onRefresh: () => void;
  onRegenerateSitemap: () => Promise<void>;
  onBroadcastIndexNow: () => Promise<void>;
  actionLoading: string | null;
}

export const SiteExecutiveOverviewTab: React.FC<SiteExecutiveOverviewTabProps> = ({
  seoStatus,
  traffic,
  engineStatus,
  contactCount,
  pendingDecisionsCount,
  onNavigateTab,
  onRefresh,
  onRegenerateSitemap,
  onBroadcastIndexNow,
  actionLoading,
}) => {
  const catalog = seoStatus?.catalog || {};
  const sitemap = seoStatus?.sitemap || {};
  const server = seoStatus?.server || {};
  const metrics = traffic?.metrics;

  const categoryEntries = Object.entries(catalog.categoryCounts || {})
    .map(([cat, count]) => ({ cat, count: Number(count) }))
    .sort((a, b) => b.count - a.count);

  const maxCatCount = categoryEntries[0]?.count || 1;
  const seoCoveragePct = catalog.total
    ? Math.round(((catalog.customSeoCount || 0) / catalog.total) * 100)
    : 0;

  const formatUptime = (secs: number) => {
    if (!secs) return '—';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  return (
    <div className="space-y-6">
      {/* Top Executive Banner */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-black text-white">
              لوحة القيادة التنفيذية — KYRAXO Control Center
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Live Production
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            إدارة مركزية حقيقية للكتالوج، السيو واللغات الـ 11، خريطة الموقع، الإعلانات، رسائل الزوار، ومحرك الاكتساب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onRegenerateSitemap}
            disabled={actionLoading !== null}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${actionLoading === 'sitemap' ? 'animate-spin' : ''}`} />
            {actionLoading === 'sitemap' ? 'جاري التحديث...' : 'تحديث Sitemap'}
          </button>

          <button
            onClick={onBroadcastIndexNow}
            disabled={actionLoading !== null}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 transition disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" />
            {actionLoading === 'indexnow' ? 'جاري الإرسال...' : 'إرسال IndexNow'}
          </button>

          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-dark-750 text-slate-200 border border-dark-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            تحديث البيانات
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigateTab('catalog')}
          className="text-left bg-dark-900 border border-dark-800 hover:border-primary-500/40 rounded-2xl p-5 transition group"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>إجمالي الألعاب</span>
            <Gamepad2 className="w-4 h-4 text-primary-400 group-hover:scale-110 transition" />
          </div>
          <div className="text-2xl font-black text-white">{(catalog.total || 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">
            <span className="text-emerald-400 font-semibold">{catalog.active || 0} نشطة</span>
            {' · '}
            <span>{catalog.featured || 0} مميزة</span>
            {' · '}
            <span>{catalog.trending || 0} رائجة</span>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('analytics')}
          className="text-left bg-dark-900 border border-dark-800 hover:border-emerald-500/40 rounded-2xl p-5 transition group"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>الزيارات (آخر 7 أيام)</span>
            <Eye className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition" />
          </div>
          <div className="text-2xl font-black text-white">
            {(metrics?.pageViews ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 inline-flex items-center gap-1.5">
            <Play className="w-3 h-3 text-cyan-400" />
            <span>{(metrics?.totalSessions ?? 0).toLocaleString()} جلسة</span>
            {' · '}
            <span>{traffic?.realtime?.activeUsers ?? 0} متصل الآن</span>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('seo')}
          className="text-left bg-dark-900 border border-dark-800 hover:border-cyan-500/40 rounded-2xl p-5 transition group"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>فهرسة Sitemap & SEO</span>
            <Globe2 className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition" />
          </div>
          <div className="text-2xl font-black text-white">
            {(sitemap.urlCount || 0).toLocaleString()} <span className="text-xs font-semibold text-slate-400">URL</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            <span>11 لغة</span>
            {' · '}
            <span className="text-amber-300">{catalog.customSeoCount || 0} ميتا مخصصة ({seoCoveragePct}%)</span>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('inbox')}
          className="text-left bg-dark-900 border border-dark-800 hover:border-amber-500/40 rounded-2xl p-5 transition group"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>الرسائل وصحة السيرفر</span>
            <Server className="w-4 h-4 text-amber-400 group-hover:scale-110 transition" />
          </div>
          <div className="text-2xl font-black text-white flex items-center gap-2">
            <span>{contactCount}</span>
            <span className="text-xs font-semibold text-slate-400">رسالة تواصل</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Uptime: {formatUptime(server.uptimeSeconds)} · RAM: {server.memoryRssMb || 0} MB
          </div>
        </button>
      </div>

      {/* External Platforms Hub (GSC, GA4, AdSense, Keyword Planner) */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary-400" />
          <span>مركز المنصات الخارجية المرتبطة (Google Official Dashboards)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <a
            href="https://search.google.com/u/1/search-console?resource_id=https%3A%2F%2Fkyraxo.com%2F"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-4 rounded-xl bg-dark-950 border border-dark-800 hover:border-blue-500/50 transition group"
          >
            <div className="flex items-center gap-3">
              <Search className="w-5 h-5 text-blue-400" />
              <div>
                <div className="text-xs font-bold text-white">Search Console</div>
                <div className="text-[11px] text-slate-400">الفهرسة والأداء</div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400" />
          </a>

          <a
            href="https://analytics.google.com/analytics/web/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-4 rounded-xl bg-dark-950 border border-dark-800 hover:border-amber-500/50 transition group"
          >
            <div className="flex items-center gap-3">
              <BarChart3 className="w-5 h-5 text-amber-400" />
              <div>
                <div className="text-xs font-bold text-white">Google Analytics 4</div>
                <div className="text-[11px] text-slate-400">G-32GLYY3LKL</div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400" />
          </a>

          <a
            href="https://adsense.google.com/adsense/u/1/pub-1216297804150458/home"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-4 rounded-xl bg-dark-950 border border-dark-800 hover:border-emerald-500/50 transition group"
          >
            <div className="flex items-center gap-3">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              <div>
                <div className="text-xs font-bold text-white">Google AdSense</div>
                <div className="text-[11px] text-slate-400">pub-1216297804150458</div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" />
          </a>

          <a
            href="https://ads.google.com/aw/keywordplanner/home"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-4 rounded-xl bg-dark-950 border border-dark-800 hover:border-purple-500/50 transition group"
          >
            <div className="flex items-center gap-3">
              <Globe2 className="w-5 h-5 text-purple-400" />
              <div>
                <div className="text-xs font-bold text-white">Keyword Planner</div>
                <div className="text-[11px] text-slate-400">بحث الكلمات المفتاحية</div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-purple-400" />
          </a>
        </div>
      </div>

      {/* Category Distribution & System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-primary-400" />
            <span>توزيع الألعاب حسب الفئات ({categoryEntries.length} فئة)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categoryEntries.map(({ cat, count }) => {
              const pct = Math.round((count / maxCatCount) * 100);
              return (
                <div key={cat} className="bg-dark-950/70 border border-dark-800 rounded-xl p-3">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-200 capitalize">{cat}</span>
                    <span className="font-bold text-primary-400">{count}</span>
                  </div>
                  <div className="w-full h-1.5 bg-dark-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary-500 to-cyan-400 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>فحوصات الجاهزية السريعة</span>
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800">
              <span className="text-slate-300">robots.txt (حجب /search)</span>
              <span className={`font-bold ${seoStatus?.robots?.disallowsSearch ? 'text-emerald-400' : 'text-rose-400'}`}>
                {seoStatus?.robots?.disallowsSearch ? 'مفعّل ✓' : 'غير مفعّل'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800">
              <span className="text-slate-300">ads.txt (AdSense Pub ID)</span>
              <span className={`font-bold ${seoStatus?.adsTxt?.hasPublisherId ? 'text-emerald-400' : 'text-rose-400'}`}>
                {seoStatus?.adsTxt?.hasPublisherId ? 'موجود ✓' : 'ناقص'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800">
              <span className="text-slate-300">محرك الاكتساب التلقائي</span>
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                {engineStatus?.status || 'IDLE'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800">
              <span className="text-slate-300">قرارات المالك المعلقة</span>
              <button
                onClick={() => onNavigateTab('decisions')}
                className="font-bold text-amber-300 hover:underline"
              >
                {pendingDecisionsCount} معلّق
              </button>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-dark-950 border border-dark-800">
              <span className="text-slate-300">صندوق رسائل التواصل</span>
              <button
                onClick={() => onNavigateTab('inbox')}
                className="font-bold text-primary-400 hover:underline inline-flex items-center gap-1"
              >
                <Mail className="w-3.5 h-3.5" />
                {contactCount} رسالة
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
