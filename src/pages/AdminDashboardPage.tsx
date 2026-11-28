import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  adminService,
  EngineStatus,
  TrafficAnalyticsData,
} from '../services/adminService';
import { AdminHeader } from '../components/admin/AdminHeader';
import { AdminLoginModal } from '../components/admin/AdminLoginModal';

// Enterprise Site Management Tabs
import { SiteExecutiveOverviewTab } from '../components/admin/SiteExecutiveOverviewTab';
import { SiteGamesManagerTab } from '../components/admin/SiteGamesManagerTab';
import { SeoMonetizationTab } from '../components/admin/SeoMonetizationTab';
import { InboxAuditTab } from '../components/admin/InboxAuditTab';
import { GoogleAnalyticsTab } from '../components/admin/GoogleAnalyticsTab';
import { CouncilOperationsTab } from '../components/admin/CouncilOperationsTab';
import { CouncilDeploymentTab } from '../components/admin/CouncilDeploymentTab';
import { CouncilDecisionsTab } from '../components/admin/CouncilDecisionsTab';

import {
  LayoutDashboard,
  Activity,
  Gamepad2,
  Globe2,
  Mail,
  Cpu,
  Rocket,
  Gavel,
} from 'lucide-react';

export type CouncilTabId =
  | 'overview'
  | 'analytics'
  | 'catalog'
  | 'seo'
  | 'inbox'
  | 'operations'
  | 'deployments'
  | 'decisions';

export const AdminDashboardPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const getTabFromPath = (path: string): CouncilTabId => {
    const segment = path.replace(/^\/(admin|owner)\/?/, '').split('/')[0];
    const validTabs: CouncilTabId[] = [
      'overview',
      'analytics',
      'catalog',
      'seo',
      'inbox',
      'operations',
      'deployments',
      'decisions',
    ];
    if (validTabs.includes(segment as CouncilTabId)) {
      return segment as CouncilTabId;
    }
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<CouncilTabId>(() => getTabFromPath(location.pathname));

  useEffect(() => {
    const tabFromUrl = getTabFromPath(location.pathname);
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [location.pathname]);

  const handleTabChange = (tabId: CouncilTabId) => {
    setActiveTab(tabId);
    navigate(tabId === 'overview' ? '/admin' : `/admin/${tabId}`);
  };

  // Real Site & Operational State
  const [seoStatus, setSeoStatus] = useState<any>(null);
  const [trafficAnalytics, setTrafficAnalytics] = useState<TrafficAnalyticsData | null>(null);
  const [gamesList, setGamesList] = useState<any[]>([]);
  const [contactMessages, setContactMessages] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [councilOperations, setCouncilOperations] = useState<any>(null);
  const [councilDeployments, setCouncilDeployments] = useState<any>(null);
  const [pendingDecisionsCount, setPendingDecisionsCount] = useState<number>(0);

  // Engine & SEO action states
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [lastActionOutput, setLastActionOutput] = useState<string | null>(null);

  useEffect(() => {
    adminService.getSession().then((session) => {
      setIsAuthenticated(session.authenticated);
    });
  }, []);

  const refreshAllData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [
        seoRes,
        trafficRes,
        gamesRes,
        contactRes,
        auditRes,
        opsRes,
        deploymentsRes,
        decisionsRes,
        statusRes,
      ] = await Promise.all([
        adminService.getSeoStatus().catch(() => null),
        adminService.getTrafficAnalytics('7d').catch(() => null),
        adminService.getGames().catch(() => ({ games: [], count: 0 })),
        adminService.getContactMessages().catch(() => ({ messages: [], count: 0 })),
        adminService.getAuditLogs({ limit: 80 }).catch(() => ({ logs: [], count: 0 })),
        adminService.getCouncilOperations().catch(() => null),
        adminService.getCouncilDeployments().catch(() => null),
        adminService.getDecisions().catch(() => ({ decisions: [] })),
        adminService.getEngineStatus().catch(() => null),
      ]);

      if (seoRes) setSeoStatus(seoRes);
      if (trafficRes) setTrafficAnalytics(trafficRes);
      if (gamesRes?.games) setGamesList(gamesRes.games);
      if (contactRes?.messages) setContactMessages(contactRes.messages);
      if (auditRes?.logs) setAuditLogs(auditRes.logs);
      if (opsRes) setCouncilOperations(opsRes);
      if (deploymentsRes) setCouncilDeployments(deploymentsRes);
      if (statusRes) setEngineStatus(statusRes);

      const decList = decisionsRes?.decisions || [];
      setPendingDecisionsCount(
        decList.filter(
          (d: any) => d.status === 'PENDING_OWNER_REVIEW' || d.status === 'PENDING_OWNER_DECISION'
        ).length
      );
    } catch (err) {
      console.warn('Dashboard data fetch error:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAllData();
      const interval = setInterval(refreshAllData, 15000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, refreshAllData]);

  const handleLogin = async (username: string, password: string) => {
    const res = await adminService.login(username, password);
    if (res.success) {
      setIsAuthenticated(true);
      await refreshAllData();
    }
  };

  const handleLogout = async () => {
    await adminService.logout();
    setIsAuthenticated(false);
  };

  const handleStartEngine = async () => {
    await adminService.startEngine();
    await refreshAllData();
  };

  const handlePauseEngine = async () => {
    await adminService.pauseEngine();
    await refreshAllData();
  };

  const handleDiscoverNow = async () => {
    setIsDiscovering(true);
    try {
      await adminService.triggerDiscovery();
      setTimeout(refreshAllData, 1000);
    } finally {
      setTimeout(() => setIsDiscovering(false), 2500);
    }
  };

  const handleRegenerateSitemap = async () => {
    setActionLoading('sitemap');
    try {
      const res = await adminService.regenerateSitemap();
      setLastActionOutput(res.output || 'Sitemap regenerated.');
      await refreshAllData();
    } catch (err: any) {
      setLastActionOutput(`Error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleBroadcastIndexNow = async () => {
    setActionLoading('indexnow');
    try {
      const res = await adminService.broadcastIndexNow();
      setLastActionOutput(res.output || 'IndexNow broadcast complete.');
      await refreshAllData();
    } catch (err: any) {
      setLastActionOutput(`Error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  if (isAuthenticated === null) {
    return <div className="p-12 text-center text-slate-400">Verifying administrator session...</div>;
  }

  if (!isAuthenticated) {
    return <AdminLoginModal onLogin={handleLogin} />;
  }

  const liveUsersBadge = trafficAnalytics?.realtime?.activeUsers || 0;

  interface NavTabItem {
    id: CouncilTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeColor?: string;
  }

  const navTabs: NavTabItem[] = [
    { id: 'overview', label: 'لوحة القيادة', icon: LayoutDashboard },
    {
      id: 'analytics',
      label: 'الزيارات والتحليلات',
      icon: Activity,
      badge: liveUsersBadge,
      badgeColor: 'bg-emerald-500 text-slate-950 font-black',
    },
    {
      id: 'catalog',
      label: 'الألعاب ومحرر SEO',
      icon: Gamepad2,
      badge: gamesList.length || undefined,
      badgeColor: 'bg-primary-500/20 text-primary-300',
    },
    { id: 'seo', label: 'SEO وSitemap والإعلانات', icon: Globe2 },
    {
      id: 'inbox',
      label: 'الرسائل وسجل الأمان',
      icon: Mail,
      badge: contactMessages.length || undefined,
      badgeColor: 'bg-cyan-500/20 text-cyan-300',
    },
    { id: 'operations', label: 'محرك الأتمتة', icon: Cpu },
    { id: 'deployments', label: 'السيرفر والنشر', icon: Rocket },
    {
      id: 'decisions',
      label: 'قرارات المالك',
      icon: Gavel,
      badge: pendingDecisionsCount,
      badgeColor: 'bg-amber-500 text-slate-950 font-bold',
    },
  ];

  return (
    <div className="min-h-screen bg-dark-950 pb-16">
      <AdminHeader
        status={engineStatus}
        onStart={handleStartEngine}
        onPause={handlePauseEngine}
        onDiscover={handleDiscoverNow}
        onLogout={handleLogout}
        isDiscovering={isDiscovering}
      />

      {/* Tabs Navigation Bar */}
      <div className="bg-dark-900/80 backdrop-blur border-b border-dark-800 px-6 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto scrollbar-none">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => handleTabChange(t.id)}
                className={`flex items-center gap-2 py-3.5 px-4 border-b-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary-500 text-primary-400 bg-primary-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-dark-800/40'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {t.badge !== undefined && t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      t.badgeColor || 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Tab Viewport */}
      <div className="max-w-7xl mx-auto px-6 pt-6">
        {activeTab === 'overview' && (
          <SiteExecutiveOverviewTab
            seoStatus={seoStatus}
            traffic={trafficAnalytics}
            engineStatus={engineStatus}
            contactCount={contactMessages.length}
            pendingDecisionsCount={pendingDecisionsCount}
            onNavigateTab={(tab) => handleTabChange(tab as CouncilTabId)}
            onRefresh={refreshAllData}
            onRegenerateSitemap={handleRegenerateSitemap}
            onBroadcastIndexNow={handleBroadcastIndexNow}
            actionLoading={actionLoading}
          />
        )}

        {activeTab === 'analytics' && (
          <GoogleAnalyticsTab onRefresh={refreshAllData} />
        )}

        {activeTab === 'catalog' && (
          <SiteGamesManagerTab
            games={gamesList}
            onRefresh={refreshAllData}
          />
        )}

        {activeTab === 'seo' && (
          <SeoMonetizationTab
            seoStatus={seoStatus}
            botActivity={(trafficAnalytics as any)?.botActivity}
            onRegenerateSitemap={handleRegenerateSitemap}
            onBroadcastIndexNow={handleBroadcastIndexNow}
            actionLoading={actionLoading}
            lastActionOutput={lastActionOutput}
          />
        )}

        {activeTab === 'inbox' && (
          <InboxAuditTab
            messages={contactMessages}
            auditLogs={auditLogs}
            onRefresh={refreshAllData}
          />
        )}

        {activeTab === 'operations' && (
          <CouncilOperationsTab
            telemetry={councilOperations}
            onRefresh={refreshAllData}
          />
        )}

        {activeTab === 'deployments' && (
          <CouncilDeploymentTab
            deploymentData={councilDeployments}
          />
        )}

        {activeTab === 'decisions' && (
          <CouncilDecisionsTab
            onRefresh={refreshAllData}
          />
        )}
      </div>
    </div>
  );
};
