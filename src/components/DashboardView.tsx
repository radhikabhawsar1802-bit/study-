import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Play,
  Plus,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  SUBJECT_COLORS,
  formatDurationShort,
  formatHoursDecimal,
  formatTimeOfDay,
  formatTimerClock,
  getDDayLabel,
  getGroupLevelInfo,
} from '../lib/studyLevels';
import type { DashboardPayload, GroupSummary, SubjectWithToday } from '../types';
import { Avatar } from './Avatar';
import { GroupEmblem } from './GroupEmblem';

interface DashboardViewProps {
  data: DashboardPayload;
  nowMs: number;
  onStartSubjectSession: (subject: SubjectWithToday, groupId: string | null) => void;
  onStartQuickSession: (groupId?: string | null) => void;
  onStopSession: () => void;
  onOpenFocus: () => void;
  onOpenGroups: () => void;
  onOpenGroupDetail: (groupId: string) => void;
  onOpenStats: () => void;
  onCreateGroup: () => void;
  onRefresh: () => Promise<void>;
  busyAction: boolean;
}

export function DashboardView({
  data,
  nowMs,
  onStartSubjectSession,
  onStartQuickSession,
  onStopSession,
  onOpenFocus,
  onOpenGroups,
  onOpenGroupDetail,
  onOpenStats,
  onCreateGroup,
  onRefresh,
  busyAction,
}: DashboardViewProps) {
  const { user, stats, subjects, activeSession, myGroups, livePeers } = data;

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    user.defaultGroupId || myGroups[0]?.id || ''
  );

  // Add subject inline drawer
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0].hex);
  const [subjectBusy, setSubjectBusy] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);

  // Quick D-Day editor modal
  const [showDDayEditor, setShowDDayEditor] = useState(false);
  const [examTitle, setExamTitle] = useState(user.examTitle || '');
  const [examDate, setExamDate] = useState(user.examDate || '');
  const [savingDDay, setSavingDDay] = useState(false);

  const activeElapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - new Date(activeSession.startedAt).getTime()) / 1000))
    : 0;

  const todayWithActive = stats.dailySeconds + activeElapsedSeconds;
  const goalSeconds = Math.max(900, stats.dailyGoalMinutes * 60);
  const goalPercent = Math.min(100, Math.round((todayWithActive / goalSeconds) * 100));

  const dDayLabel = getDDayLabel(user.examDate);
  const todayDisplay = new Date(nowMs).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  async function handleAddSubject(e: FormEvent) {
    e.preventDefault();
    setSubjectError(null);
    setSubjectBusy(true);
    try {
      await api.createSubject({ name: newSubjectName.trim(), color: newSubjectColor });
      setNewSubjectName('');
      setShowAddSubject(false);
      await onRefresh();
    } catch (err) {
      setSubjectError(err instanceof Error ? err.message : 'Could not add subject.');
    } finally {
      setSubjectBusy(false);
    }
  }

  async function handleDeleteSubject(id: string) {
    try {
      await api.deleteSubject(id);
      await onRefresh();
    } catch {
      // ignore
    }
  }

  async function handleSaveDDay(e: FormEvent) {
    e.preventDefault();
    setSavingDDay(true);
    try {
      await api.updateProfile({ examTitle: examTitle.trim(), examDate });
      setShowDDayEditor(false);
      await onRefresh();
    } finally {
      setSavingDDay(false);
    }
  }

  async function handleDefaultGroupChange(gid: string) {
    setSelectedGroupId(gid);
    try {
      await api.updateProfile({ defaultGroupId: gid || null });
    } catch {
      // keep local selection
    }
  }

  return (
    <div className="space-y-6">
      {/* Main YPT-style Study Desk Hero + Subject Timer Wall */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Giant YPT Total Timer Card + Subject Timers */}
        <div className="lg:col-span-7 space-y-5">
          {/* Today's Total Timer Header (YPT Signature) */}
          <div className="rounded-3xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-6 sm:p-8 text-white study-shadow-lg relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 -right-14 h-48 w-48 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-[#C4B5FD]/20 blur-2xl"
            />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-medium text-white/85">
                {todayDisplay}
              </span>
              <button
                type="button"
                onClick={() => {
                  setExamTitle(user.examTitle || '');
                  setExamDate(user.examDate || '');
                  setShowDDayEditor(true);
                }}
                className="min-h-[32px] px-3 rounded-lg bg-white/16 hover:bg-white/24 backdrop-blur-xs text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {user.examTitle && dDayLabel
                    ? `${user.examTitle} · ${dDayLabel}`
                    : 'Set exam D-Day'}
                </span>
              </button>
            </div>

            <div className="relative z-10 mt-6 mb-5 text-center">
              <p className="text-xs font-medium text-white/80 mb-1">
                {activeSession
                  ? `Studying ${activeSession.subject} · ${activeSession.groupName}`
                  : "Today's total study time"}
              </p>
              <button
                type="button"
                onClick={onOpenFocus}
                className="font-mono tabular-nums text-[2.8rem] sm:text-[3.5rem] font-semibold leading-none tracking-tight text-white hover:opacity-90 transition-opacity"
              >
                {formatTimerClock(todayWithActive)}
              </button>
            </div>

            {/* Daily goal bar */}
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-white/85">
                <span>Daily goal ({stats.dailyGoalMinutes} min)</span>
                <span className="font-mono tabular-nums font-medium">{goalPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${goalPercent}%` }}
                />
              </div>
            </div>

            {activeSession && (
              <div className="relative z-10 mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenFocus}
                  className="min-h-[42px] px-4 rounded-xl bg-white text-[#2563EB] text-xs font-semibold hover:bg-[#F5F7FF] transition-colors"
                >
                  Open full clock
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={onStopSession}
                  className="min-h-[42px] px-4 rounded-xl bg-[#141B2D]/40 hover:bg-[#141B2D]/60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop & save</span>
                </button>
              </div>
            )}
          </div>

          {/* YPT Subject List with Direct Play/Stop buttons */}
          <div className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                  Subjects
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Tap play on any subject to start studying right away
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSubject((v) => !v)}
                className="min-h-[38px] px-3 rounded-xl bg-[#EEF2FF] text-[#4F46E5] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#E0E7FF] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add subject</span>
              </button>
            </div>

            {myGroups.length > 0 && !activeSession && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[#F7F9FC] px-3.5 py-2.5">
                <span className="text-xs text-[#56617C] shrink-0">Active group</span>
                <select
                  aria-label="Active study group"
                  value={selectedGroupId}
                  onChange={(e) => void handleDefaultGroupChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#141B2D] text-right focus:outline-none max-w-[65%] truncate"
                >
                  <option value="">Solo Focus</option>
                  {myGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {showAddSubject && (
              <form
                onSubmit={handleAddSubject}
                className="mb-4 rounded-2xl bg-[#F7F9FC] border border-[#E3E8F4] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="Subject name (e.g., Organic Chemistry)"
                    className="flex-1 min-h-[42px] rounded-xl bg-white border border-[#DCE2F0] px-3 text-sm text-[#141B2D] focus:outline-none focus:border-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddSubject(false)}
                    aria-label="Cancel"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-white text-[#56617C] flex items-center justify-center border border-[#DCE2F0]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {SUBJECT_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setNewSubjectColor(c.hex)}
                        aria-label={c.label}
                        className={`h-7 w-7 rounded-full flex items-center justify-center transition-transform ${
                          newSubjectColor === c.hex ? 'scale-110 ring-2 ring-offset-2 ring-[#4F46E5]' : ''
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {newSubjectColor === c.hex && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={subjectBusy}
                    className="min-h-[38px] px-4 rounded-xl bg-[#141B2D] text-white text-xs font-semibold hover:bg-[#1E2942] disabled:opacity-60"
                  >
                    {subjectBusy ? 'Adding...' : 'Save subject'}
                  </button>
                </div>
                {subjectError && <p className="text-xs text-[#DC2626]">{subjectError}</p>}
              </form>
            )}

            <div className="divide-y divide-[#EDF1FA]">
              {subjects.map((subject) => {
                const isRunningThis =
                  activeSession &&
                  ((activeSession.subjectId && activeSession.subjectId === subject.id) ||
                    (!activeSession.subjectId &&
                      activeSession.subject.toLowerCase() === subject.name.toLowerCase()));

                const subjectSeconds =
                  subject.todaySeconds + (isRunningThis ? activeElapsedSeconds : 0);

                return (
                  <div
                    key={subject.id}
                    className={`py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 transition-colors ${
                      isRunningThis ? 'bg-[#F5F7FF] -mx-3 px-3 rounded-2xl' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          isRunningThis
                            ? onStopSession()
                            : onStartSubjectSession(
                                subject,
                                selectedGroupId || myGroups[0]?.id || null
                              )
                        }
                        aria-label={isRunningThis ? `Stop ${subject.name}` : `Start ${subject.name}`}
                        className="h-11 w-11 rounded-full flex items-center justify-center shrink-0 text-white shadow-sm hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                        style={{ backgroundColor: subject.color }}
                      >
                        {isRunningThis ? (
                          <Square className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 fill-current ml-0.5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141B2D] truncate">
                          {subject.name}
                        </p>
                        <p className="text-[11px] text-[#6E7891] mt-0.5">
                          {isRunningThis
                            ? `Studying live since ${formatTimeOfDay(activeSession.startedAt)}`
                            : subject.totalSeconds > 0
                              ? `${formatDurationShort(subject.totalSeconds)} all-time`
                              : 'Ready to focus'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono tabular-nums text-sm font-semibold ${
                          isRunningThis ? 'text-[#4F46E5]' : 'text-[#141B2D]'
                        }`}
                      >
                        {formatTimerClock(subjectSeconds)}
                      </span>
                      {!isRunningThis && subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSubject(subject.id)}
                          aria-label={`Delete ${subject.name}`}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#A0ABC0] hover:text-[#DC2626] hover:bg-[#FEE2E2] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {subjects.length === 0 && (
                <div className="py-6 text-center">
                  <p className="text-xs text-[#68738E]">Add a subject above to start tracking.</p>
                  <button
                    type="button"
                    onClick={() => onStartQuickSession(selectedGroupId || null)}
                    className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    Start quick timer
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Stats strip + Live Peers + Groups */}
        <div className="lg:col-span-5 space-y-5">
          {/* Compact 2x2 KPI Summary */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenStats}
              className="rounded-2xl bg-white p-4 study-shadow text-left hover:ring-1 hover:ring-[#C7D2FE] transition-all"
            >
              <p className="text-xs text-[#56617C]">This week</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#141B2D]">
                {formatDurationShort(stats.weeklySeconds + activeElapsedSeconds)}
              </p>
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="rounded-2xl bg-white p-4 study-shadow text-left hover:ring-1 hover:ring-[#C7D2FE] transition-all"
            >
              <p className="text-xs text-[#56617C]">This month</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#141B2D]">
                {formatDurationShort(stats.monthlySeconds + activeElapsedSeconds)}
              </p>
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="rounded-2xl bg-white p-4 study-shadow text-left hover:ring-1 hover:ring-[#C7D2FE] transition-all"
            >
              <p className="text-xs text-[#56617C]">Study streak</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#4F46E5]">
                {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'day' : 'days'}
              </p>
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="rounded-2xl bg-white p-4 study-shadow text-left hover:ring-1 hover:ring-[#C7D2FE] transition-all"
            >
              <p className="text-xs text-[#56617C]">All-time</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#141B2D]">
                {formatDurationShort(stats.totalSeconds + activeElapsedSeconds)}
              </p>
            </button>
          </div>

          {/* Live Group Peers */}
          <div className="rounded-3xl bg-white p-5 study-shadow">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#141B2D]">
                  Studying right now
                </h2>
                <p className="text-xs text-[#56617C]">Real friends active in your groups</p>
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5]">
                {livePeers.length} live
              </span>
            </div>

            {livePeers.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F9FC] p-4 text-center">
                <p className="text-xs font-medium text-[#3C465E]">No group members studying yet</p>
                <p className="mt-1 text-[11px] text-[#68738E]">
                  Invite friends with a group code to see their live desk timers here.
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
                      className="w-full py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={peer.name} src={peer.avatarUrl} size="sm" isStudying />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#141B2D] truncate">
                            {peer.name}
                          </p>
                          <p className="text-[11px] text-[#56617C] truncate">
                            {peer.subject} · {peer.groupName}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5]">
                          {formatTimerClock(elapsed)}
                        </p>
                        <p className="text-[10px] text-[#6E7891] flex items-center justify-end gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          <span>{formatTimeOfDay(peer.startedAt)}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Your Study Groups */}
          <div className="rounded-3xl bg-white p-5 study-shadow">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#141B2D]">
                  Your study groups
                </h2>
                <p className="text-xs text-[#56617C]">Icons evolve as group hours grow</p>
              </div>
              <button
                type="button"
                onClick={onCreateGroup}
                aria-label="Create study group"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center hover:bg-[#E0E7FF]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {myGroups.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F9FC] p-5 text-center">
                <Users className="h-7 w-7 text-[#94A3B8] mx-auto mb-2" />
                <p className="text-xs font-medium text-[#141B2D]">Create your first study group</p>
                <p className="mt-1 text-[11px] text-[#56617C]">
                  Share the invite code with friends to unlock your YPT live study desk.
                </p>
                <button
                  type="button"
                  onClick={onCreateGroup}
                  className="mt-3 min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-xs font-semibold"
                >
                  Create group
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {myGroups.slice(0, 4).map((group: GroupSummary) => {
                  const lvl = getGroupLevelInfo(group.totalStudySeconds);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => onOpenGroupDetail(group.id)}
                      className="w-full rounded-2xl border border-[#EAEEF8] p-3 text-left hover:border-[#C7D2FE] hover:bg-[#F9FAFF] transition-all flex items-center gap-3"
                    >
                      <GroupEmblem
                        motif={group.iconMotif}
                        totalStudySeconds={group.totalStudySeconds}
                        size={48}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#141B2D] truncate">
                            {group.name}
                          </p>
                          <span className="font-mono tabular-nums text-[11px] font-medium text-[#4F46E5]">
                            Lv {lvl.level}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#56617C] mt-0.5 truncate">
                          {formatHoursDecimal(group.totalStudySeconds)} total · {group.memberCount}{' '}
                          {group.memberCount === 1 ? 'member' : 'members'}
                          {group.activeCount > 0 ? ` · ${group.activeCount} live` : ''}
                        </p>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#ECEFF8] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED]"
                            style={{ width: `${lvl.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onOpenGroups}
                  className="mt-2 min-h-[40px] w-full rounded-xl bg-[#F4F6FC] text-[#1E293B] text-xs font-semibold hover:bg-[#E8ECF8] flex items-center justify-center gap-1"
                >
                  <span>Open all groups</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* D-Day Exam Countdown Modal */}
      {showDDayEditor && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDDay}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-6 study-shadow-lg space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#141B2D]">
                Exam D-Day countdown
              </h3>
              <button
                type="button"
                onClick={() => setShowDDayEditor(false)}
                aria-label="Close"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F0F3FA] flex items-center justify-center text-[#56617C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C465E] mb-1.5">
                Target exam or goal
              </label>
              <input
                type="text"
                maxLength={48}
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g., NEET 2027, JEE Main, Semester Finals"
                className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C465E] mb-1.5">
                Exam date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              {(user.examTitle || user.examDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setExamTitle('');
                    setExamDate('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#F0F3FA] text-xs font-semibold text-[#56617C]"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={savingDDay}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold disabled:opacity-60"
              >
                {savingDDay ? 'Saving...' : 'Save D-Day'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
