import { ArrowUpRight, Clock, Play, Plus, Square, Users } from 'lucide-react';
import {
  CATEGORY_SHORT_LABELS,
  formatDurationShort,
  formatHoursDecimal,
  formatTimeOfDay,
  formatTimerClock,
  getGroupLevelInfo,
} from '../lib/studyLevels';
import type { DashboardPayload, GroupSummary } from '../types';
import { Avatar } from './Avatar';
import { GroupEmblem } from './GroupEmblem';

interface DashboardViewProps {
  data: DashboardPayload;
  nowMs: number;
  onStartQuickSession: (groupId?: string | null) => void;
  onStopSession: () => void;
  onOpenFocus: () => void;
  onOpenGroups: () => void;
  onOpenGroupDetail: (groupId: string) => void;
  onOpenStats: () => void;
  onCreateGroup: () => void;
  busyAction: boolean;
}

export function DashboardView({
  data,
  nowMs,
  onStartQuickSession,
  onStopSession,
  onOpenFocus,
  onOpenGroups,
  onOpenGroupDetail,
  onOpenStats,
  onCreateGroup,
  busyAction,
}: DashboardViewProps) {
  const { user, stats, activeSession, myGroups, livePeers, weeklySeries } = data;
  const firstName = user.name.split(/\s+/)[0] || user.name;

  const activeElapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - new Date(activeSession.startedAt).getTime()) / 1000))
    : 0;

  const todayWithActive = stats.dailySeconds + activeElapsedSeconds;
  const goalSeconds = Math.max(900, stats.dailyGoalMinutes * 60);
  const goalPercent = Math.min(100, Math.round((todayWithActive / goalSeconds) * 100));

  const maxBarSeconds = Math.max(3600, ...weeklySeries.map((p) => p.seconds));

  const hour = new Date(nowMs).getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Hero focus banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-3xl bg-white p-6 sm:p-7 study-shadow flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#56617C]">
              {CATEGORY_SHORT_LABELS[user.category]}
              <span className="mx-2 text-[#C5CEE3]" aria-hidden="true">·</span>
              Daily goal {stats.dailyGoalMinutes} min
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141B2D]"
              style={{ textWrap: 'balance' }}
            >
              {greeting}, {firstName}
            </h1>
            <p className="text-sm text-[#56617C] max-w-md leading-relaxed">
              {activeSession
                ? `You are studying ${activeSession.subject} in ${activeSession.groupName}. Keep your calm pace.`
                : livePeers.length > 0
                  ? `${livePeers.length} ${livePeers.length === 1 ? 'peer is' : 'peers are'} studying right now in your groups.`
                  : 'Start a quiet study session to grow your personal streak and evolve your group emblem.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeSession ? (
              <>
                <button
                  type="button"
                  onClick={onOpenFocus}
                  className="min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold flex items-center gap-2.5 study-shadow-lg hover:brightness-105 transition-all"
                >
                  <span className="h-2 w-2 rounded-full bg-white timer-breathe" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    {formatTimerClock(activeElapsedSeconds)}
                  </span>
                  <span className="text-white/80 font-normal">Open timer</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={onStopSession}
                  className="min-h-[48px] px-4 rounded-xl bg-[#F0F3FA] text-[#141B2D] text-sm font-medium flex items-center gap-2 hover:bg-[#E5EAF6] transition-colors disabled:opacity-60"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop & save</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onStartQuickSession(myGroups[0]?.id ?? null)}
                  className="min-h-[48px] px-6 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold flex items-center gap-2 study-shadow-lg hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start live session</span>
                </button>
                <button
                  type="button"
                  onClick={onCreateGroup}
                  className="min-h-[48px] px-4 rounded-xl bg-[#F0F3FA] text-[#141B2D] text-sm font-medium flex items-center gap-2 hover:bg-[#E5EAF6] transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  <span>New group</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Daily goal ring card */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#EEF3FF] via-[#F4F1FF] to-white border border-[#E5E9F6] p-6 sm:p-7 flex items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <p className="text-xs font-medium text-[#4F46E5]">Today&apos;s focus goal</p>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#141B2D]">
              {formatDurationShort(todayWithActive)}
            </p>
            <p className="text-xs text-[#56617C]">
              {goalPercent}% of {stats.dailyGoalMinutes} min target
              {stats.dailySessions > 0 && ` · ${stats.dailySessions} saved`}
            </p>
            <button
              type="button"
              onClick={onOpenStats}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] min-h-[32px]"
            >
              <span>View study statistics</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative h-28 w-28 shrink-0">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="goal-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="#DDE4F4"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="url(#goal-ring-grad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 48}
                strokeDashoffset={2 * Math.PI * 48 * (1 - goalPercent / 100)}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono tabular-nums text-lg font-semibold text-[#141B2D]">
                {goalPercent}%
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-column summary KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Daily total</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {formatDurationShort(todayWithActive)}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">
            {stats.dailySessions} {stats.dailySessions === 1 ? 'session' : 'sessions'}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Weekly total</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {formatDurationShort(stats.weeklySeconds + activeElapsedSeconds)}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">Last 7 days</p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Monthly total</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {formatDurationShort(stats.monthlySeconds + activeElapsedSeconds)}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">Last 30 days</p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Study streak</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">Keep it gentle</p>
        </div>
      </section>

      {/* Main 2-column content: Live Peers & Weekly Rhythm + My Groups */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Currently Studying Peers */}
          <div className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                  Studying right now
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Live focus sessions shared inside your study groups
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGroups}
                className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] whitespace-nowrap shrink-0 min-h-[36px] px-2"
              >
                All groups
              </button>
            </div>

            {livePeers.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F9FC] p-6 text-center">
                <p className="text-sm font-medium text-[#3C465E]">Quiet room right now</p>
                <p className="mt-1 text-xs text-[#68738E]">
                  Start a live session or join another study group to study alongside peers.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF1FA]">
                {livePeers.map((peer) => {
                  const elapsed = Math.max(
                    0,
                    Math.floor((nowMs - new Date(peer.startedAt).getTime()) / 1000)
                  );
                  return (
                    <button
                      key={peer.sessionId}
                      type="button"
                      onClick={() => peer.groupId && onOpenGroupDetail(peer.groupId)}
                      className="w-full py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:bg-[#F7F9FC] -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={peer.name} src={peer.avatarUrl} size="md" isStudying />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-[#141B2D] truncate">
                              {peer.name}
                            </span>
                            <span className="text-xs text-[#7B86A0] truncate">
                              @{peer.username}
                            </span>
                          </div>
                          <p className="text-xs text-[#56617C] truncate mt-0.5">
                            {peer.subject}
                            <span className="mx-1.5 text-[#C5CEE3]">·</span>
                            {peer.groupName}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#4F46E5]">
                          {formatTimerClock(elapsed)}
                        </p>
                        <p className="text-[11px] text-[#6E7891] mt-0.5 flex items-center justify-end gap-1">
                          <Clock className="h-3 w-3" />
                          <span>{formatTimeOfDay(peer.startedAt)}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7-day study bar chart */}
          <div className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                  Weekly rhythm
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Daily completed study hours over the past 7 days
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenStats}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 min-h-[36px] px-2"
              >
                Full history
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2.5 sm:gap-4 items-end h-40 pt-4">
              {weeklySeries.map((pt, idx) => {
                const isToday = idx === weeklySeries.length - 1;
                const displaySec = pt.seconds + (isToday ? activeElapsedSeconds : 0);
                const heightPct = displaySec > 0 ? Math.max(8, (displaySec / maxBarSeconds) * 100) : 4;
                return (
                  <div key={pt.date} className="flex flex-col items-center gap-2 h-full justify-end">
                    <span className="font-mono tabular-nums text-[10px] sm:text-[11px] text-[#56617C]">
                      {displaySec > 0 ? formatHoursDecimal(displaySec) : '0m'}
                    </span>
                    <div className="w-full max-w-[38px] h-24 rounded-xl bg-[#F0F3FA] flex items-end overflow-hidden">
                      <div
                        className={`w-full rounded-xl transition-all duration-500 ${
                          isToday
                            ? 'bg-gradient-to-t from-[#2563EB] to-[#7C3AED]'
                            : displaySec > 0
                              ? 'bg-gradient-to-t from-[#93C5FD] to-[#818CF8]'
                              : 'bg-transparent'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        isToday ? 'text-[#2563EB]' : 'text-[#68738E]'
                      }`}
                    >
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Your Evolving Study Groups */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl bg-white p-5 sm:p-6 study-shadow h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                  Your study groups
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Emblems evolve as your group studies together
                </p>
              </div>
              <button
                type="button"
                onClick={onCreateGroup}
                aria-label="Create study group"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center hover:bg-[#E0E7FF] transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {myGroups.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                <Users className="h-8 w-8 text-[#94A3B8] mb-3" />
                <p className="text-sm font-medium text-[#141B2D]">No groups yet</p>
                <p className="mt-1 text-xs text-[#56617C] max-w-xs">
                  Create a private circle for friends or explore public study rooms.
                </p>
                <button
                  type="button"
                  onClick={onOpenGroups}
                  className="mt-4 min-h-[44px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
                >
                  Explore groups
                </button>
              </div>
            ) : (
              <div className="space-y-3 flex-1">
                {myGroups.slice(0, 5).map((group: GroupSummary) => {
                  const lvl = getGroupLevelInfo(group.totalStudySeconds);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => onOpenGroupDetail(group.id)}
                      className="w-full rounded-2xl border border-[#EAEEF8] p-3.5 text-left hover:border-[#C7D2FE] hover:bg-[#F9FAFF] transition-all flex items-center gap-3.5"
                    >
                      <GroupEmblem
                        motif={group.iconMotif}
                        totalStudySeconds={group.totalStudySeconds}
                        size={52}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#141B2D] truncate">
                            {group.name}
                          </p>
                          <span className="font-mono tabular-nums text-xs font-medium text-[#4F46E5] shrink-0">
                            Lv {lvl.level}
                          </span>
                        </div>
                        <p className="text-xs text-[#56617C] mt-0.5 truncate">
                          {formatHoursDecimal(group.totalStudySeconds)} total
                          <span className="mx-1.5 text-[#C5CEE3]">·</span>
                          {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                          {group.visibility === 'private' && (
                            <>
                              <span className="mx-1.5 text-[#C5CEE3]">·</span>
                              Private
                            </>
                          )}
                        </p>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#ECEFF8] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] transition-all duration-500"
                            style={{ width: `${lvl.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenGroups}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-[#F4F6FC] text-[#1E293B] text-xs font-semibold hover:bg-[#E8ECF8] transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Browse public & private groups</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
