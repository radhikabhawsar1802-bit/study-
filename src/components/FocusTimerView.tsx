import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Play, Square, Sun } from 'lucide-react';
import {
  formatHoursDecimal,
  formatTimeOfDay,
  formatTimerClock,
  getGroupLevelInfo,
} from '../lib/studyLevels';
import type { GroupSummary, LiveMemberSession, SubjectWithToday } from '../types';
import { GroupEmblem } from './GroupEmblem';
import { StudyDeskIcon } from './StudyDeskIcon';

interface FocusTimerViewProps {
  activeSession: LiveMemberSession | null;
  subjects: SubjectWithToday[];
  myGroups: GroupSummary[];
  livePeers: LiveMemberSession[];
  nowMs: number;
  busyAction: boolean;
  onStartSession: (
    groupId: string | null,
    subject: string,
    subjectId?: string | null,
    subjectColor?: string
  ) => Promise<void>;
  onStopSession: () => Promise<void>;
  onOpenGroupDetail: (groupId: string) => void;
}

export function FocusTimerView({
  activeSession,
  subjects,
  myGroups,
  livePeers,
  nowMs,
  busyAction,
  onStartSession,
  onStopSession,
  onOpenGroupDetail,
}: FocusTimerViewProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    activeSession?.groupId || myGroups[0]?.id || ''
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    activeSession?.subjectId || subjects[0]?.id || ''
  );
  const [customSubject, setCustomSubject] = useState(activeSession?.subject || '');
  const [clockMode, setClockMode] = useState<'stopwatch' | 'pomodoro'>('stopwatch');
  const [presetMinutes, setPresetMinutes] = useState<number>(50);
  const [keepAwake, setKeepAwake] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    let active = true;
    async function manageWakeLock() {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (keepAwake && activeSession && nav.wakeLock) {
        try {
          const lock = await nav.wakeLock.request('screen');
          if (active) wakeLockRef.current = lock;
          else await lock.release();
        } catch {
          setKeepAwake(false);
        }
      } else if (wakeLockRef.current) {
        await wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    }
    void manageWakeLock();
    return () => {
      active = false;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [keepAwake, activeSession]);

  const elapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - new Date(activeSession.startedAt).getTime()) / 1000))
    : 0;

  const targetSeconds = presetMinutes * 60;
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
  const ringProgress = activeSession
    ? Math.min(1, elapsedSeconds / Math.max(60, targetSeconds))
    : 0;

  const displaySeconds =
    clockMode === 'pomodoro'
      ? activeSession
        ? remainingSeconds
        : targetSeconds
      : elapsedSeconds;

  const chosenSubject = subjects.find((s) => s.id === selectedSubjectId) || null;
  const ringColor = activeSession?.subjectColor || chosenSubject?.color || 'var(--ypt-accent)';

  const currentGroup = myGroups.find(
    (g) => g.id === (activeSession ? activeSession.groupId : selectedGroupId)
  );

  const peersInRoom = livePeers.filter((peer) =>
    currentGroup ? peer.groupId === currentGroup.id : true
  );

  const circumference = 2 * Math.PI * 116;

  async function handleStart() {
    await onStartSession(
      selectedGroupId || null,
      customSubject.trim() || chosenSubject?.name || 'Deep focused study',
      chosenSubject?.id || null,
      chosenSubject?.color
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <section className="lg:col-span-7 rounded-3xl ypt-surface border ypt-border p-5 sm:p-8 study-shadow flex flex-col items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold ypt-ink">
              Focus clock
            </h1>
            <p className="text-xs ypt-muted mt-0.5">
              {activeSession
                ? `Started ${formatTimeOfDay(activeSession.startedAt)} · ${activeSession.groupName}`
                : 'Stopwatch or Pomodoro countdown for deep study'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeSession && (
              <button
                type="button"
                onClick={() => setKeepAwake((v) => !v)}
                className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border ${
                  keepAwake
                    ? 'ypt-accent-soft border-[var(--ypt-accent-border)]'
                    : 'ypt-surface-soft ypt-muted ypt-border'
                }`}
                title="Keep screen awake while studying"
              >
                <Sun className="h-3.5 w-3.5" />
                <span>{keepAwake ? 'Awake' : 'Wake'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Stopwatch vs Pomodoro Switcher + Presets */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2.5 mb-3">
          <div className="inline-flex p-1 rounded-xl ypt-surface-soft border ypt-border">
            <button
              type="button"
              onClick={() => setClockMode('stopwatch')}
              className={`min-h-[32px] px-3.5 rounded-lg text-xs font-semibold transition-all ${
                clockMode === 'stopwatch' ? 'ypt-surface ypt-ink shadow-sm' : 'ypt-muted'
              }`}
            >
              Stopwatch
            </button>
            <button
              type="button"
              onClick={() => setClockMode('pomodoro')}
              className={`min-h-[32px] px-3.5 rounded-lg text-xs font-semibold transition-all ${
                clockMode === 'pomodoro' ? 'ypt-surface ypt-ink shadow-sm' : 'ypt-muted'
              }`}
            >
              Pomodoro
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl ypt-surface-soft border ypt-border">
            {[25, 50, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setPresetMinutes(mins)}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-all ${
                  presetMinutes === mins ? 'ypt-accent-bg' : 'ypt-muted'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        {/* Breathing halo + Crisp SVG Timer Ring */}
        <div className="relative my-2 sm:my-4 flex items-center justify-center h-[264px] w-[264px] sm:h-[296px] sm:w-[296px]">
          {activeSession && (
            <div
              aria-hidden="true"
              className="absolute inset-4 rounded-full blur-2xl timer-breathe opacity-25"
              style={{ backgroundColor: ringColor }}
            />
          )}
          <svg
            viewBox="0 0 260 260"
            className="h-full w-full -rotate-90 relative z-10"
            aria-hidden="true"
          >
            <circle
              cx="130"
              cy="130"
              r="116"
              fill="none"
              stroke="var(--ypt-surface-soft)"
              strokeWidth="12"
            />
            <circle
              cx="130"
              cy="130"
              r="116"
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - ringProgress)}
              className="transition-all duration-700"
            />
          </svg>

          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6">
            <span className="text-xs font-semibold ypt-muted mb-1">
              {activeSession ? activeSession.subject : chosenSubject?.name || 'Ready to focus'}
            </span>
            <span className="font-mono tabular-nums text-[2.65rem] sm:text-[3.1rem] font-bold tracking-tight ypt-ink">
              {formatTimerClock(displaySeconds)}
            </span>
            <span className="mt-1.5 text-xs ypt-muted font-medium">
              {clockMode === 'pomodoro'
                ? activeSession && remainingSeconds === 0
                  ? 'Block complete! Great job.'
                  : `${presetMinutes}m countdown`
                : activeSession
                  ? `${Math.round(ringProgress * 100)}% of ${presetMinutes}m target`
                  : `Target ${presetMinutes}m block`}
            </span>
          </div>
        </div>

        {!activeSession ? (
          <div className="w-full max-w-md space-y-4 mt-3">
            {subjects.length > 0 && (
              <div>
                <span className="block text-xs font-medium ypt-muted mb-2">
                  Choose subject
                </span>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((sub) => {
                    const active = selectedSubjectId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubjectId(sub.id);
                          setCustomSubject('');
                        }}
                        className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                          active
                            ? 'ypt-accent-soft border-[var(--ypt-accent-border)]'
                            : 'ypt-surface-soft ypt-border ypt-ink'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: sub.color }}
                        />
                        <span>{sub.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="focus-subject"
                className="block text-xs font-medium ypt-muted mb-1.5"
              >
                Or custom topic
              </label>
              <input
                id="focus-subject"
                type="text"
                maxLength={80}
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder={chosenSubject ? chosenSubject.name : 'e.g., Electrostatics numericals'}
                className="w-full min-h-[44px] rounded-xl ypt-surface-soft border ypt-border px-3.5 text-sm ypt-ink focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium ypt-muted mb-2">
                Study room
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId('')}
                  className={`min-h-[42px] px-3 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                    selectedGroupId === ''
                      ? 'ypt-accent-soft border-[var(--ypt-accent-border)]'
                      : 'ypt-surface-soft ypt-border ypt-ink'
                  }`}
                >
                  <span>Solo Focus</span>
                  {selectedGroupId === '' && <Check className="h-3.5 w-3.5" />}
                </button>
                {myGroups.map((group) => {
                  const active = selectedGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setSelectedGroupId(group.id)}
                      className={`min-h-[42px] px-3 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all ${
                        active
                          ? 'ypt-accent-soft border-[var(--ypt-accent-border)]'
                          : 'ypt-surface-soft ypt-border ypt-ink'
                      }`}
                    >
                      <span className="truncate">{group.name}</span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleStart()}
              className="w-full min-h-[50px] rounded-2xl ypt-accent-bg text-sm font-bold flex items-center justify-center gap-2 study-shadow disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{busyAction ? 'Starting...' : 'Start Focus Session'}</span>
            </button>
          </div>
        ) : (
          <div className="w-full max-w-sm mt-4 space-y-3 text-center">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void onStopSession()}
              className="w-full min-h-[50px] rounded-2xl ypt-accent-bg text-sm font-bold flex items-center justify-center gap-2 study-shadow disabled:opacity-60"
            >
              <Square className="h-4 w-4 fill-current" />
              <span>{busyAction ? 'Saving...' : 'Stop & Save Session'}</span>
            </button>
            <p className="text-xs ypt-muted">
              Timer updates live on your timetable and group study desk.
            </p>
          </div>
        )}
      </section>

      {/* Right panel: Active room & lit desk peers */}
      <aside className="lg:col-span-5 space-y-4">
        {currentGroup && (
          <button
            type="button"
            onClick={() => onOpenGroupDetail(currentGroup.id)}
            className="w-full rounded-3xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow text-left flex items-center gap-4 hover:opacity-95 transition-opacity"
          >
            <GroupEmblem
              motif={currentGroup.iconMotif}
              totalStudySeconds={currentGroup.totalStudySeconds}
              size={58}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold ypt-accent uppercase tracking-wider">
                Active room
              </p>
              <h2 className="font-display text-base font-bold ypt-ink truncate mt-0.5">
                {currentGroup.name}
              </h2>
              <p className="text-xs ypt-muted mt-0.5">
                Lv {getGroupLevelInfo(currentGroup.totalStudySeconds).level} ·{' '}
                {formatHoursDecimal(currentGroup.totalStudySeconds)} logged
              </p>
            </div>
          </button>
        )}

        <div className="rounded-3xl ypt-surface border ypt-border p-4 sm:p-5 study-shadow">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm sm:text-base font-semibold ypt-ink">
              Studying with you
            </h2>
            <span className="text-xs ypt-muted flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 ypt-accent" />
              {peersInRoom.length} live
            </span>
          </div>

          {peersInRoom.length === 0 ? (
            <div className="py-5 text-center space-y-1.5">
              <div className="flex justify-center">
                <StudyDeskIcon isStudying={false} size={50} />
              </div>
              <p className="text-xs ypt-muted">
                No other group members live right now. Stay locked in!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {peersInRoom.slice(0, 6).map((peer) => {
                const peerElapsed = Math.max(
                  0,
                  Math.floor((nowMs - new Date(peer.startedAt).getTime()) / 1000)
                );
                return (
                  <div
                    key={peer.sessionId}
                    className="ypt-surface-soft rounded-2xl p-2.5 flex flex-col items-center text-center border ypt-border"
                  >
                    <StudyDeskIcon isStudying color={peer.subjectColor} size={44} />
                    <p className="mt-1 text-xs font-semibold ypt-ink truncate max-w-full">
                      {peer.name.split(/\s+/)[0]}
                    </p>
                    <p className="font-mono tabular-nums text-[11px] font-bold ypt-accent">
                      {formatTimerClock(peerElapsed)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
