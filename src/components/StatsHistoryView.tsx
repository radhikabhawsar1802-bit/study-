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
  const [period, setPeriod] = useState<PeriodKey>('daily');

  if (loading && !data) {
    return (
      <div className="rounded-3xl bg-white p-10 study-shadow text-center text-sm text-[#56617C]">
        Loading your study timeline and statistics...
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

  const {
    stats,
    dailySeries,
    weeklySeries,
    monthlySeries,
    todayBlocks,
    subjectBreakdown,
    groupBreakdown,
    sessions,
  } = data;

  const activeSeries =
    period === 'daily' ? dailySeries : period === 'weekly' ? weeklySeries : monthlySeries;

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
  const totalSubjectSecs = Math.max(
    1,
    subjectBreakdown.reduce((sum, s) => sum + s.seconds, 0)
  );
  const totalGroupSecs = Math.max(
    1,
    groupBreakdown.reduce((sum, g) => sum + g.seconds, 0)
  );

  const hourRows = Array.from({ length: 18 }, (_, i) => i + 5); // 5 AM to 10 PM compact default + extra if studied
  const extraHours = todayBlocks
    .map((b) => b.hour)
    .filter((h) => !hourRows.includes(h));
  const visibleHours = Array.from(new Set([...hourRows, ...extraHours])).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#141B2D]">
            Timeline & statistics
          </h1>
          <p className="text-sm text-[#56617C] mt-0.5">
            24-hour study timetable, subject totals, and full session history
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl ypt-surface-soft border ypt-border self-start">
          {(['daily', 'weekly', 'monthly'] as PeriodKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium capitalize transition-all ${
                period === key ? 'ypt-surface ypt-ink shadow-sm' : 'ypt-muted'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow">
          <p className="text-xs ypt-muted capitalize">{period} focus</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-bold ypt-ink">
            {formatDurationShort(activeTotalSeconds)}
          </p>
          <p className="mt-1 text-xs ypt-faint">
            {activeSessionCount} {activeSessionCount === 1 ? 'session' : 'sessions'}
          </p>
        </div>
        <div className="rounded-2xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow">
          <p className="text-xs ypt-muted">All-time total</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-bold ypt-ink">
            {formatDurationShort(stats.totalSeconds)}
          </p>
          <p className="mt-1 text-xs ypt-faint">{stats.totalSessions} completed</p>
        </div>
        <div className="rounded-2xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow">
          <p className="text-xs ypt-muted">Average session</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-bold ypt-ink">
            {stats.totalSessions > 0
              ? formatDurationShort(Math.round(stats.totalSeconds / stats.totalSessions))
              : '0m'}
          </p>
          <p className="mt-1 text-xs ypt-faint">Per block</p>
        </div>
        <div className="rounded-2xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow">
          <p className="text-xs ypt-muted">Current streak</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl sm:text-2xl font-bold ypt-accent">
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs ypt-faint">Consecutive days</p>
        </div>
      </section>

      {/* YPT 24-Hour Timetable + Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Iconic YPT 10-Minute × 24-Hour Timetable Matrix */}
        <div className="lg:col-span-5 rounded-3xl ypt-surface border ypt-border p-4 sm:p-6 study-shadow">
          <div className="mb-3.5">
            <h2 className="font-display text-base sm:text-lg font-semibold ypt-ink">
              10-min study timetable
            </h2>
            <p className="text-xs ypt-muted mt-0.5">
              Each row is 1 hour split into six 10-minute planner blocks
            </p>
          </div>

          <div className="rounded-xl border ypt-border overflow-hidden">
            <div className="grid grid-cols-[2.2rem_1fr] ypt-surface-soft border-b ypt-border text-[10px] font-mono ypt-muted">
              <span className="py-1.5 text-center border-r ypt-border">Hr</span>
              <div className="grid grid-cols-6 divide-x ypt-border">
                {['10', '20', '30', '40', '50', '60'].map((m) => (
                  <span key={m} className="py-1.5 text-center">
                    {m}
                  </span>
                ))}
              </div>
            </div>
            <div className="divide-y ypt-border">
              {visibleHours.map((hour) => {
                const blocks = todayBlocks.filter((b) => b.hour === hour);
                const hourLabel = String(hour).padStart(2, '0');
                return (
                  <div key={hour} className="grid grid-cols-[2.2rem_1fr] items-stretch">
                    <span className="font-mono tabular-nums text-[10px] ypt-muted flex items-center justify-center border-r ypt-border ypt-surface-soft">
                      {hourLabel}
                    </span>
                    <div className="relative h-5 grid grid-cols-6 divide-x ypt-border">
                      {[0, 1, 2, 3, 4, 5].map((slot) => (
                        <div key={slot} className="h-full" />
                      ))}
                      {blocks.map((block, idx) => (
                        <div
                          key={`${block.sessionId}-${idx}`}
                          title={`${block.subject} (${block.startMinute}–${block.endMinute}m)`}
                          className="absolute top-[2px] bottom-[2px] rounded-[3px] opacity-90"
                          style={{
                            left: `${(block.startMinute / 60) * 100}%`,
                            width: `${Math.max(2.5, ((block.endMinute - block.startMinute) / 60) * 100)}%`,
                            backgroundColor: block.subjectColor,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Bar chart + Subject & Group breakdown */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl ypt-surface border ypt-border p-5 sm:p-6 study-shadow">
            <h2 className="font-display text-base sm:text-lg font-semibold ypt-ink capitalize">
              {period} study chart
            </h2>
            <p className="text-xs ypt-muted mt-0.5 mb-5">
              {period === 'daily'
                ? 'Focus blocks across today'
                : period === 'weekly'
                  ? 'Daily totals over the last 7 days'
                  : 'Rolling 5-day totals over the past 30 days'}
            </p>
            <div
              className="grid gap-2 sm:gap-3 items-end h-40 pt-2"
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
                    <span className="font-mono tabular-nums text-[10px] sm:text-[11px] ypt-muted">
                      {pt.seconds > 0 ? formatHoursDecimal(pt.seconds) : '0m'}
                    </span>
                    <div className="w-full max-w-[44px] h-24 rounded-xl ypt-surface-soft flex items-end overflow-hidden">
                      <div
                        className="w-full rounded-xl transition-all"
                        style={{
                          height: `${pct}%`,
                          backgroundColor:
                            isLatest && pt.seconds > 0
                              ? 'var(--ypt-accent)'
                              : pt.seconds > 0
                                ? 'color-mix(in srgb, var(--ypt-accent) 45%, transparent)'
                                : 'transparent',
                        }}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-3xl ypt-surface border ypt-border p-5 study-shadow">
              <h3 className="font-display text-sm font-semibold ypt-ink mb-3">
                By subject
              </h3>
              {subjectBreakdown.length === 0 ? (
                <p className="text-xs ypt-muted">No sessions yet.</p>
              ) : (
                <div className="space-y-3">
                  {subjectBreakdown.map((item) => {
                    const share = Math.round((item.seconds / totalSubjectSecs) * 100);
                    return (
                      <div key={item.subject} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium ypt-ink flex items-center gap-2 truncate">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.subjectColor }}
                            />
                            <span className="truncate">{item.subject}</span>
                          </span>
                          <span className="font-mono tabular-nums ypt-muted shrink-0">
                            {formatDurationShort(item.seconds)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full ypt-surface-soft overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, share)}%`,
                              backgroundColor: item.subjectColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-3xl ypt-surface border ypt-border p-5 study-shadow">
              <h3 className="font-display text-sm font-semibold ypt-ink mb-3">
                By study group
              </h3>
              {groupBreakdown.length === 0 ? (
                <p className="text-xs ypt-muted">No sessions yet.</p>
              ) : (
                <div className="space-y-3">
                  {groupBreakdown.map((item) => {
                    const share = Math.round((item.seconds / totalGroupSecs) * 100);
                    return (
                      <div key={item.groupId || 'solo'} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium ypt-ink truncate">
                            {item.groupName}
                          </span>
                          <span className="font-mono tabular-nums ypt-accent font-semibold shrink-0">
                            {formatDurationShort(item.seconds)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full ypt-surface-soft overflow-hidden">
                          <div
                            className="h-full rounded-full ypt-accent-bg"
                            style={{ width: `${Math.max(4, share)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Complete session history */}
      <section className="rounded-3xl ypt-surface border ypt-border p-5 sm:p-6 study-shadow">
        <div className="mb-4">
          <h2 className="font-display text-base sm:text-lg font-semibold ypt-ink">
            Complete session history
          </h2>
          <p className="text-xs ypt-muted mt-0.5">
            Private to you — exact start time, end time, and duration
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-2xl ypt-surface-soft p-8 text-center">
            <Clock className="h-7 w-7 ypt-faint mx-auto mb-2.5" />
            <p className="text-sm font-medium ypt-ink">No sessions recorded yet</p>
            <p className="mt-1 text-xs ypt-muted">
              Tap play on any subject on Timer to record your first session.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b ypt-border text-xs font-medium ypt-muted">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Subject & room</th>
                  <th className="py-3 pr-4">Start time</th>
                  <th className="py-3 pr-4">End time</th>
                  <th className="py-3 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y ypt-border text-sm">
                {sessions.map((ses) => (
                  <tr key={ses.id}>
                    <td className="py-3.5 pr-4 text-xs font-medium ypt-muted whitespace-nowrap">
                      {formatSessionDate(ses.startedAt)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium ypt-ink flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ses.subjectColor || 'var(--ypt-accent)' }}
                        />
                        <span>{ses.subject}</span>
                      </p>
                      <p className="text-xs ypt-faint mt-0.5 pl-4.5">{ses.groupName}</p>
                    </td>
                    <td className="py-3.5 pr-4 font-mono tabular-nums text-xs ypt-muted whitespace-nowrap">
                      {formatTimeOfDay(ses.startedAt)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono tabular-nums text-xs ypt-muted whitespace-nowrap">
                      {formatTimeOfDay(ses.endedAt)}
                    </td>
                    <td className="py-3.5 text-right font-mono tabular-nums text-xs font-bold ypt-accent whitespace-nowrap">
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
