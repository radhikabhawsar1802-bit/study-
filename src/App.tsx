import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  Clock,
  Moon,
  Sun,
  Timer,
  User,
  Users,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { DashboardView } from './components/DashboardView';
import { FocusTimerView } from './components/FocusTimerView';
import { GroupsView } from './components/GroupsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StatsHistoryView } from './components/StatsHistoryView';
import { useTheme } from './hooks/useTheme';
import { api, getAuthToken } from './lib/api';
import { formatDurationShort, formatTimerClock } from './lib/studyLevels';
import type {
  DashboardPayload,
  SessionsStatsPayload,
  StudentPrivateProfile,
  SubjectWithToday,
} from './types';

type TabKey = 'home' | 'focus' | 'groups' | 'stats' | 'profile';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: typeof Timer }> = [
  { key: 'home', label: 'Timer', icon: Timer },
  { key: 'focus', label: 'Focus', icon: Clock },
  { key: 'groups', label: 'Groups', icon: Users },
  { key: 'stats', label: 'Insights', icon: CalendarClock },
  { key: 'profile', label: 'More', icon: User },
];

export default function App() {
  const { theme, setTheme, cycleTheme } = useTheme();
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<StudentPrivateProfile | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [sessionsData, setSessionsData] = useState<SessionsStatsPayload | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3400);
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await api.dashboard();
      setDashboard(data);
      setUser(data.user);
    } catch {
      // handled silently on background refresh
    }
  }, []);

  const refreshSessions = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await api.getSessions();
      setSessionsData(data);
    } catch {
      // ignore transient error
    } finally {
      setLoadingStats(false);
    }
  }, []);

  // Check existing session cookie on mount
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load dashboard & subscribe to real-time SSE updates when signed in
  useEffect(() => {
    if (!user?.id) {
      setDashboard(null);
      setSessionsData(null);
      return;
    }

    void refreshDashboard();

    const token = getAuthToken();
    const controller = new AbortController();
    let reconnectTimer: number | null = null;
    let disposed = false;

    async function connectStream() {
      if (disposed) return;
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch('/api/stream', {
          headers,
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!disposed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';
          for (const chunk of chunks) {
            if (chunk.includes('event: presence_update') || chunk.includes('event: group_update')) {
              void refreshDashboard();
            }
          }
        }
      } catch {
        // reconnect quietly unless disposed
      }
      if (!disposed) {
        reconnectTimer = window.setTimeout(connectStream, 4500);
      }
    }

    void connectStream();

    return () => {
      disposed = true;
      controller.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [user?.id, refreshDashboard]);

  // Load stats when switching to Stats tab
  useEffect(() => {
    if (user?.id && activeTab === 'stats') {
      void refreshSessions();
    }
  }, [user?.id, activeTab, refreshSessions]);

  // Smooth 1-second clock tick for live timers
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function handleStartSession(
    groupId: string | null,
    subject: string,
    subjectId?: string | null,
    subjectColor?: string
  ) {
    setBusyAction(true);
    try {
      await api.startSession({ groupId, subject, subjectId, subjectColor });
      await refreshDashboard();
      setNowMs(Date.now());
      showToast('Live study session started.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not start session.');
    } finally {
      setBusyAction(false);
    }
  }

  function handleStartSubjectSession(subject: SubjectWithToday, groupId: string | null) {
    void handleStartSession(groupId, subject.name, subject.id, subject.color);
  }

  async function handleStopSession() {
    setBusyAction(true);
    try {
      const res = await api.stopSession();
      await Promise.all([refreshDashboard(), refreshSessions()]);
      showToast(
        `Session saved (${formatDurationShort(res.session.durationSeconds)}).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not stop session.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setDashboard(null);
    setSessionsData(null);
    setSelectedGroupId(null);
    setActiveTab('home');
  }

  function openGroupDetail(groupId: string) {
    setSelectedGroupId(groupId);
    setActiveTab('groups');
  }

  function openCreateGroup() {
    setActiveTab('groups');
    setSelectedGroupId(null);
    setShowCreateGroupModal(true);
  }

  function openGroupFocus(groupId: string) {
    setActiveTab('focus');
    if (!dashboard?.activeSession) {
      const group = dashboard?.myGroups.find((g) => g.id === groupId);
      void handleStartSession(groupId, group ? `${group.name} session` : 'Focused study');
    }
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] flex items-center justify-center study-shadow">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="3.4" fill="#DDD6FE" />
            </svg>
          </div>
          <p className="font-display text-sm font-medium text-[#56617C]">Loading StudySphere...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(signedInUser) => {
          setUser(signedInUser);
          setActiveTab('home');
        }}
      />
    );
  }

  const activeSession = dashboard?.activeSession ?? null;
  const activeElapsed = activeSession
    ? Math.max(0, Math.floor((nowMs - new Date(activeSession.startedAt).getTime()) / 1000))
    : 0;

  return (
    <div className="min-h-screen ypt-canvas flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 ypt-surface border-r ypt-border z-30">
        <div className="p-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl ypt-hero flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="1.9" />
                <path d="M12 7.5V12L15 14" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <span className="font-display text-lg font-bold tracking-tight ypt-ink">
              StudySphere
            </span>
          </div>
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Switch theme"
            title="Switch theme (Orange / Dark / Blue)"
            className="h-9 w-9 rounded-xl ypt-surface-soft ypt-muted flex items-center justify-center hover:opacity-80 transition-opacity"
          >
            {theme === 'midnight' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  if (item.key === 'groups') setSelectedGroupId(null);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-all ${
                  active
                    ? 'ypt-accent-soft'
                    : 'ypt-muted hover:opacity-90'
                }`}
              >
                <Icon className="h-[19px] w-[19px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 space-y-3 border-t ypt-border">
          <PWAInstallButton variant="sidebar" />
          {activeSession && (
            <button
              type="button"
              onClick={() => setActiveTab('focus')}
              className="w-full rounded-2xl ypt-hero p-3.5 text-left text-white study-shadow hover:brightness-105 transition-all"
            >
              <div className="flex items-center justify-between text-[11px] text-white/85">
                <span>Studying live</span>
                <span className="h-2 w-2 rounded-full bg-white timer-breathe" aria-hidden="true" />
              </div>
              <p className="mt-1 font-mono tabular-nums text-lg font-bold">
                {formatTimerClock(activeElapsed)}
              </p>
              <p className="text-[11px] text-white/85 truncate">{activeSession.subject}</p>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:opacity-90 transition-opacity text-left"
          >
            <Avatar
              name={user.name}
              src={user.avatarUrl}
              size="sm"
              isStudying={Boolean(activeSession)}
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold ypt-ink truncate">{user.name}</p>
              <p className="text-[11px] ypt-muted truncate">@{user.username}</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Bold YPT-style Compact Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-13 pt-safe px-4 ypt-topbar flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" stroke="#FFFFFF" strokeWidth="2" />
              <path d="M12 7.5V12L15 14" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-display text-base font-bold tracking-tight text-white">
              StudySphere
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {!activeSession && <PWAInstallButton variant="compact" />}
            {activeSession && (
              <button
                type="button"
                onClick={() => setActiveTab('focus')}
                className="h-7 px-2.5 rounded-lg bg-white/20 text-white font-mono tabular-nums text-xs font-bold flex items-center gap-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white timer-breathe" aria-hidden="true" />
                {formatTimerClock(activeElapsed)}
              </button>
            )}
            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Switch theme"
              className="h-9 w-9 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/15"
            >
              {theme === 'midnight' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </header>

        <main className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 lg:py-7 ${activeTab === 'home' ? 'pt-0 sm:pt-5' : 'pt-4 sm:pt-5'}`}>
          {activeTab === 'home' && dashboard && (
            <DashboardView
              data={dashboard}
              nowMs={nowMs}
              busyAction={busyAction}
              onStartSubjectSession={handleStartSubjectSession}
              onStartQuickSession={(groupId) =>
                void handleStartSession(groupId ?? null, 'Focused study session')
              }
              onStopSession={() => void handleStopSession()}
              onOpenFocus={() => setActiveTab('focus')}
              onOpenGroups={() => {
                setSelectedGroupId(null);
                setActiveTab('groups');
              }}
              onOpenGroupDetail={openGroupDetail}
              onOpenStats={() => setActiveTab('stats')}
              onCreateGroup={openCreateGroup}
              onRefresh={refreshDashboard}
            />
          )}

          {activeTab === 'home' && !dashboard && (
            <div className="rounded-3xl bg-white p-10 study-shadow text-center text-sm text-[#56617C]">
              Preparing your study dashboard...
            </div>
          )}

          {activeTab === 'focus' && dashboard && (
            <FocusTimerView
              activeSession={dashboard.activeSession}
              subjects={dashboard.subjects}
              myGroups={dashboard.myGroups}
              livePeers={dashboard.livePeers}
              nowMs={nowMs}
              busyAction={busyAction}
              onStartSession={handleStartSession}
              onStopSession={handleStopSession}
              onOpenGroupDetail={openGroupDetail}
            />
          )}

          {activeTab === 'groups' && dashboard && (
            <GroupsView
              currentUserId={user.id}
              myGroups={dashboard.myGroups}
              discoverGroups={dashboard.discoverGroups}
              selectedGroupId={selectedGroupId}
              nowMs={nowMs}
              showCreateModal={showCreateGroupModal}
              onCloseCreateModal={() => setShowCreateGroupModal(false)}
              onOpenCreateModal={() => setShowCreateGroupModal(true)}
              onSelectGroup={setSelectedGroupId}
              onGroupsChanged={refreshDashboard}
              onStartGroupSession={openGroupFocus}
            />
          )}

          {activeTab === 'stats' && (
            <StatsHistoryView data={sessionsData} loading={loadingStats} />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              theme={theme}
              onThemeChange={setTheme}
              onUserUpdated={(updated) => {
                setUser(updated);
                void refreshDashboard();
              }}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* YPT-style Crisp Fixed Bottom Tab Bar for Mobile */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 ypt-surface border-t ypt-border pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-15 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  if (item.key === 'groups') setSelectedGroupId(null);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'ypt-accent' : 'ypt-muted'
                }`}
              >
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.4 : 1.75} />
                <span className={`text-[10px] tracking-tight ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Connectivity status */}
      <OfflineIndicator />

      {/* Non-blocking Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#141B2D] text-white px-4 py-2.5 text-xs font-medium study-shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
