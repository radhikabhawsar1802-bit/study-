import { useState } from 'react';
import { Clock } from 'lucide-react';
import {
  formatDurationShort,
  formatHoursDecimal,
  formatSessionDate,
  formatTimeOfDay,
} from '../lib/studyLevels';
import type { SessionsStatsPayload } from '../types';

interface StatsHistoryViewProps {
  data: SessionsStatsPayload | null;
  loading: boolean;
}

type PeriodKey = 'daily' | 'weekly' | 'monthly';

export function StatsHistoryView({ data, loading }: StatsHistoryViewProps) {
  const [period, setPeriod] = useState<PeriodKey>('weekly');

  if (loading && !data) {
    return (
      <div className="rounded-3xl bg-white p-10 study-shadow text-center text-sm text-[#56617C]">
        Loading your study history and statistics...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl bg-white p-10 study-shadow text-center text-sm text-[#56617C]">
        Could not load study statistics right now.
      </div>
    );
  }

  const { stats, dailySeries, weeklySeries, monthlySeries, groupBreakdown, sessions } = data;

  const activeSeries =
    period === 'daily'
      ? dailySeries
      : period === 'weekly'
        ? weeklySeries
        : monthlySeries;

  const activeTotalSeconds =
    period === 'daily'
      ? stats.dailySeconds
      : period === 'weekly'
        ? stats.weeklySeconds
        : stats.monthlySeconds;

  const activeSessionCount =
    period === 'daily'
      ? stats.dailySessions
      : period === 'weekly'
        ? stats.weeklySessions
        : stats.monthlySessions;

  const maxBar = Math.max(1800, ...activeSeries.map((pt) => pt.seconds));
  const totalGroupSecs = Math.max(
    1,
    groupBreakdown.reduce((sum, g) => sum + g.seconds, 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#141B2D]">
            Statistics & history
          </h1>
          <p className="text-sm text-[#56617C] mt-0.5">
            Track your daily, weekly, and monthly focus hours and review past sessions
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#ECEFF7] self-start">
          {(['daily', 'weekly', 'monthly'] as PeriodKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium capitalize transition-all ${
                period === key
                  ? 'bg-white text-[#141B2D] shadow-sm'
                  : 'text-[#56617C] hover:text-[#141B2D]'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary KPI row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C] capitalize">{period} focus</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {formatDurationShort(activeTotalSeconds)}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">
            {activeSessionCount} {activeSessionCount === 1 ? 'session' : 'sessions'}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">All-time total</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {formatDurationShort(stats.totalSeconds)}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">{stats.totalSessions} completed</p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Average session</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {stats.totalSessions > 0
              ? formatDurationShort(Math.round(stats.totalSeconds / stats.totalSessions))
              : '0m'}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">Per completed block</p>
        </div>
        <div className="rounded-2xl bg-white p-4 sm:p-5 study-shadow">
          <p className="text-xs text-[#56617C]">Current streak</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#141B2D]">
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-[#6E7891]">Consecutive days</p>
        </div>
      </section>

      {/* Chart + Group Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-3xl bg-white p-5 sm:p-6 study-shadow">
          <div className="mb-5">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D] capitalize">
              {period} study distribution
            </h2>
            <p className="text-xs text-[#56617C] mt-0.5">
              {period === 'daily'
                ? "Today's completed study blocks by time of day"
                : period === 'weekly'
                  ? 'Hours logged across the last 7 days'
                  : 'Rolling 5-day totals over the past 30 days'}
            </p>
          </div>

          <div
            className="grid gap-2 sm:gap-3.5 items-end h-48 pt-4"
            style={{ gridTemplateColumns: `repeat(${activeSeries.length}, minmax(0, 1fr))` }}
          >
            {activeSeries.map((pt, idx) => {
              const isLatest = idx === activeSeries.length - 1;
              const pct = pt.seconds > 0 ? Math.max(8, (pt.seconds / maxBar) * 100) : 4;
              return (
                <div
                  key={pt.date}
                  className="flex flex-col items-center justify-end gap-2 h-full"
                >
                  <span className="font-mono tabular-nums text-[10px] sm:text-[11px] text-[#56617C]">
                    {pt.seconds > 0 ? formatHoursDecimal(pt.seconds) : '0m'}
                  </span>
                  <div className="w-full max-w-[46px] h-32 rounded-xl bg-[#F0F3FA] flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-xl transition-all duration-500 ${
                        isLatest && pt.seconds > 0
                          ? 'bg-gradient-to-t from-[#2563EB] to-[#7C3AED]'
                          : pt.seconds > 0
                            ? 'bg-gradient-to-t from-[#93C5FD] to-[#818CF8]'
                            : 'bg-transparent'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#68738E] truncate max-w-full">
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl bg-white p-5 sm:p-6 study-shadow">
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
            Time by study group
          </h2>
          <p className="text-xs text-[#56617C] mt-0.5 mb-5">
            Where your completed study hours have contributed
          </p>

          {groupBreakdown.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F9FC] p-6 text-center">
              <p className="text-sm font-medium text-[#3C465E]">No sessions recorded yet</p>
              <p className="mt-1 text-xs text-[#68738E]">
                Finish your first live session to see your breakdown here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupBreakdown.map((item) => {
                const share = Math.round((item.seconds / totalGroupSecs) * 100);
                return (
                  <div key={item.groupId || 'solo'} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#141B2D] truncate">
                        {item.groupName}
                      </span>
                      <span className="font-mono tabular-nums text-[#4F46E5] font-medium shrink-0">
                        {formatDurationShort(item.seconds)} · {share}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#EEF2FA] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED]"
                        style={{ width: `${Math.max(4, share)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Complete study session history */}
      <section className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
        <div className="mb-4">
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
            Complete session history
          </h2>
          <p className="text-xs text-[#56617C] mt-0.5">
            Private to you — exact start time, end time, and duration of every session
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-2xl bg-[#F7F9FC] p-8 text-center">
            <Clock className="h-7 w-7 text-[#94A3B8] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#3C465E]">Your history is empty</p>
            <p className="mt-1 text-xs text-[#68738E]">
              Start and stop a live session in the Focus tab to record your first entry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#EDF1FA] text-xs font-medium text-[#68738E]">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Subject & room</th>
                  <th className="py-3 pr-4">Start time</th>
                  <th className="py-3 pr-4">End time</th>
                  <th className="py-3 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F3FA] text-sm">
                {sessions.map((ses) => (
                  <tr key={ses.id} className="hover:bg-[#F8FAFF] transition-colors">
                    <td className="py-3.5 pr-4 text-xs font-medium text-[#3C465E] whitespace-nowrap">
                      {formatSessionDate(ses.startedAt)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-[#141B2D]">{ses.subject}</p>
                      <p className="text-xs text-[#6E7891] mt-0.5">{ses.groupName}</p>
                    </td>
                    <td className="py-3.5 pr-4 font-mono tabular-nums text-xs text-[#56617C] whitespace-nowrap">
                      {formatTimeOfDay(ses.startedAt)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono tabular-nums text-xs text-[#56617C] whitespace-nowrap">
                      {formatTimeOfDay(ses.endedAt)}
                    </td>
                    <td className="py-3.5 text-right font-mono tabular-nums text-xs font-semibold text-[#4F46E5] whitespace-nowrap">
                      {formatDurationShort(ses.durationSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
