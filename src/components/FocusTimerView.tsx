import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Play, Square, Sun } from 'lucide-react';
import {
  formatHoursDecimal,
  formatTimeOfDay,
  formatTimerClock,
  getGroupLevelInfo,
} from '../lib/studyLevels';
import type { GroupSummary, LiveMemberSession, SubjectWithToday } from '../types';
import { Avatar } from './Avatar';
import { GroupEmblem } from './GroupEmblem';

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
  const ringProgress = activeSession
    ? Math.min(1, elapsedSeconds / Math.max(60, targetSeconds))
    : 0;

  const chosenSubject = subjects.find((s) => s.id === selectedSubjectId) || null;
  const ringColor = activeSession?.subjectColor || chosenSubject?.color || '#4F46E5';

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
      chosenSubject?.color || '#4F46E5'
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 rounded-3xl bg-white p-6 sm:p-8 study-shadow flex flex-col items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#141B2D]">
              Focus clock
            </h1>
            <p className="text-xs text-[#56617C] mt-0.5">
              {activeSession
                ? `Started at ${formatTimeOfDay(activeSession.startedAt)} · ${activeSession.groupName}`
                : 'Pick a subject and room for a distraction-free block'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeSession && (
              <button
                type="button"
                onClick={() => setKeepAwake((v) => !v)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  keepAwake
                    ? 'bg-[#EEF2FF] text-[#4F46E5]'
                    : 'bg-[#F0F3FA] text-[#56617C]'
                }`}
                title="Keep screen awake while studying"
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{keepAwake ? 'Awake on' : 'Keep awake'}</span>
              </button>
            )}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0F3FA]">
              {[25, 50, 90].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setPresetMinutes(mins)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium tabular-nums transition-all ${
                    presetMinutes === mins
                      ? 'bg-white text-[#141B2D] shadow-sm'
                      : 'text-[#56617C] hover:text-[#141B2D]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Breathing halo + SVG Timer Ring */}
        <div className="relative my-2 sm:my-4 flex items-center justify-center h-[268px] w-[268px] sm:h-[296px] sm:w-[296px]">
          {activeSession && (
            <div
              aria-hidden="true"
              className="absolute inset-4 rounded-full blur-2xl timer-breathe"
              style={{ backgroundColor: `${ringColor}28` }}
            />
          )}
          <svg
            viewBox="0 0 260 260"
            className="h-full w-full -rotate-90 relative z-10"
            aria-hidden="true"
          >
            <circle cx="130" cy="130" r="116" fill="none" stroke="#EDF1FA" strokeWidth="12" />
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
            <span className="text-xs font-medium text-[#56617C] mb-1.5">
              {activeSession ? activeSession.subject : 'Ready to focus'}
            </span>
            <span className="font-mono tabular-nums text-[2.5rem] sm:text-[2.95rem] font-semibold tracking-tight text-[#141B2D]">
              {formatTimerClock(elapsedSeconds)}
            </span>
            <span className="mt-1.5 text-xs text-[#6E7891]">
              {activeSession
                ? `${Math.round(ringProgress * 100)}% of ${presetMinutes}m block`
                : `Target block: ${presetMinutes} min`}
            </span>
          </div>
        </div>

        {!activeSession ? (
          <div className="w-full max-w-md space-y-4 mt-4">
            {subjects.length > 0 && (
              <div>
                <span className="block text-xs font-medium text-[#3C465E] mb-2">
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
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                          active
                            ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E3A8A]'
                            : 'border-[#E3E8F4] bg-white text-[#3C465E]'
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
                className="block text-xs font-medium text-[#3C465E] mb-1.5"
              >
                Or type a custom topic
              </label>
              <input
                id="focus-subject"
                type="text"
                maxLength={80}
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder={chosenSubject ? chosenSubject.name : 'e.g., Electrostatics numericals'}
                className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#3C465E] mb-2">
                Count hours toward group
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId('')}
                  className={`min-h-[44px] rounded-xl border px-3.5 text-left flex items-center justify-between text-xs font-medium transition-all ${
                    selectedGroupId === ''
                      ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E3A8A]'
                      : 'border-[#E3E8F4] bg-white text-[#3C465E]'
                  }`}
                >
                  <span>Solo Focus</span>
                  {selectedGroupId === '' && <Check className="h-3.5 w-3.5" />}
                </button>
                {myGroups.map((group) => {
                  const selected = selectedGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setSelectedGroupId(group.id)}
                      className={`min-h-[44px] rounded-xl border px-3.5 text-left flex items-center justify-between gap-2 text-xs font-medium transition-all ${
                        selected
                          ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E3A8A]'
                          : 'border-[#E3E8F4] bg-white text-[#3C465E]'
                      }`}
                    >
                      <span className="truncate">{group.name}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={busyAction}
              onClick={handleStart}
              className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold flex items-center justify-center gap-2 study-shadow-lg hover:brightness-105 disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{busyAction ? 'Starting session...' : 'Start live session'}</span>
            </button>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-4 mt-4">
            <div className="rounded-2xl bg-[#F7F9FC] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#56617C]">Active room</p>
                <p className="text-sm font-semibold text-[#141B2D] truncate">
                  {activeSession.groupName}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-[#56617C]">Started</p>
                <p className="font-mono tabular-nums text-xs font-medium text-[#141B2D]">
                  {formatTimeOfDay(activeSession.startedAt)}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busyAction}
              onClick={onStopSession}
              className="w-full min-h-[50px] rounded-xl bg-[#141B2D] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#1E2942] disabled:opacity-60"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>{busyAction ? 'Saving session...' : 'Stop & save session'}</span>
            </button>
          </div>
        )}
      </section>

      <aside className="lg:col-span-5 space-y-5">
        {currentGroup && (
          <button
            type="button"
            onClick={() => onOpenGroupDetail(currentGroup.id)}
            className="w-full rounded-3xl bg-white p-5 sm:p-6 study-shadow text-left hover:ring-1 hover:ring-[#C7D2FE] transition-all"
          >
            <div className="flex items-center gap-4">
              <GroupEmblem
                motif={currentGroup.iconMotif}
                totalStudySeconds={
                  currentGroup.totalStudySeconds +
                  (activeSession?.groupId === currentGroup.id ? elapsedSeconds : 0)
                }
                size={68}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#4F46E5] font-medium">
                  Emblem Lv{' '}
                  {
                    getGroupLevelInfo(
                      currentGroup.totalStudySeconds +
                        (activeSession?.groupId === currentGroup.id ? elapsedSeconds : 0)
                    ).level
                  }{' '}
                  ·{' '}
                  {
                    getGroupLevelInfo(
                      currentGroup.totalStudySeconds +
                        (activeSession?.groupId === currentGroup.id ? elapsedSeconds : 0)
                    ).title
                  }
                </p>
                <p className="font-display text-base font-semibold text-[#141B2D] truncate mt-0.5">
                  {currentGroup.name}
                </p>
                <p className="text-xs text-[#56617C] mt-0.5">
                  {formatHoursDecimal(
                    currentGroup.totalStudySeconds +
                      (activeSession?.groupId === currentGroup.id ? elapsedSeconds : 0)
                  )}{' '}
                  group total
                </p>
              </div>
            </div>
          </button>
        )}

        <div className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
          <h2 className="font-display text-base font-semibold text-[#141B2D]">
            {currentGroup ? `Live in ${currentGroup.name}` : 'Peers studying live'}
          </h2>
          <p className="text-xs text-[#56617C] mt-0.5 mb-4">
            Real-time sessions from your group members
          </p>

          {peersInRoom.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F9FC] p-5 text-center">
              <p className="text-sm font-medium text-[#3C465E]">Quiet room right now</p>
              <p className="mt-1 text-xs text-[#68738E]">
                Invite friends to your group to study together live.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {peersInRoom.map((peer) => {
                const peerElapsed = Math.max(
                  0,
                  Math.floor((nowMs - new Date(peer.startedAt).getTime()) / 1000)
                );
                return (
                  <div
                    key={peer.sessionId}
                    className="rounded-2xl bg-[#F7F9FC] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={peer.name} src={peer.avatarUrl} size="sm" isStudying />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#141B2D] truncate">
                          {peer.name}
                        </p>
                        <p className="text-xs text-[#56617C] truncate">{peer.subject}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5]">
                        {formatTimerClock(peerElapsed)}
                      </p>
                      <p className="text-[11px] text-[#6E7891] flex items-center justify-end gap-1 mt-0.5">
                        <Clock className="h-3 w-3" />
                        <span>{formatTimeOfDay(peer.startedAt)}</span>
                      </p>
                    </div>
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
