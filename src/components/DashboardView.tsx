import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Maximize2,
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
import { GroupEmblem } from './GroupEmblem';
import { StudyDeskIcon } from './StudyDeskIcon';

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

interface DailyTask {
  id: string;
  text: string;
  done: boolean;
}

function getTaskKey(userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  return `studysphere_tasks_${userId}_${today}`;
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
  const [homeTab, setHomeTab] = useState<'subjects' | 'tasks'>('subjects');

  // Add subject inline drawer
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0].hex);
  const [subjectBusy, setSubjectBusy] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);

  // Daily planner tasks (local per-day checklist)
  const [tasks, setTasks] = useState<DailyTask[]>(() => {
    try {
      const raw = window.localStorage.getItem(getTaskKey(user.id));
      return raw ? (JSON.parse(raw) as DailyTask[]) : [];
    } catch {
      return [];
    }
  });
  const [newTaskText, setNewTaskText] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(getTaskKey(user.id), JSON.stringify(tasks));
    } catch {
      // ignore storage errors
    }
  }, [tasks, user.id]);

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
    day: 'numeric',
    month: 'short',
  });

  const doneTaskCount = tasks.filter((t) => t.done).length;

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

  function handleAddTask(e: FormEvent) {
    e.preventDefault();
    const text = newTaskText.trim();
    if (!text) return;
    setTasks((prev) => [
      { id: `${Date.now()}`, text: text.slice(0, 80), done: false },
      ...prev,
    ]);
    setNewTaskText('');
  }

  function toggleTask(id: string) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  function deleteTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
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
    <div className="space-y-4 lg:space-y-6">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left: Iconic YPT Giant Timer Header + Crisp Flat Subject Sheet */}
        <div className="lg:col-span-7 space-y-0 lg:space-y-4 -mx-4 sm:mx-0">
          {/* YPT-Style Giant Total Timer Banner */}
          <div className="ypt-hero px-5 pt-5 pb-6 sm:px-7 sm:pt-6 sm:pb-7 sm:rounded-3xl study-shadow-lg relative overflow-hidden">
            {/* Top row: date + D-Day countdown */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-semibold tracking-wide text-white/90">
                {todayDisplay}
              </span>
              <button
                type="button"
                onClick={() => {
                  setExamTitle(user.examTitle || '');
                  setExamDate(user.examDate || '');
                  setShowDDayEditor(true);
                }}
                className="min-h-[30px] px-2.5 rounded-lg bg-white/18 hover:bg-white/28 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {user.examTitle && dDayLabel
                    ? `${dDayLabel} · ${user.examTitle}`
                    : 'Set D-Day'}
                </span>
              </button>
            </div>

            {/* Huge YPT Center Clock */}
            <div className="relative z-10 mt-5 mb-5 text-center">
              <p className="text-xs font-medium text-white/85 mb-1.5 flex items-center justify-center gap-1.5">
                {activeSession ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-white timer-breathe" />
                    <span>{activeSession.subject}</span>
                  </>
                ) : (
                  <span>Total study time today</span>
                )}
              </p>
              <button
                type="button"
                onClick={onOpenFocus}
                className="font-mono tabular-nums text-[3.1rem] sm:text-[3.8rem] font-bold leading-none tracking-tight text-white hover:opacity-90 transition-opacity"
                aria-label="Open full-screen focus clock"
              >
                {formatTimerClock(todayWithActive)}
              </button>
            </div>

            {/* Sleek YPT Daily Target Strip */}
            <div className="relative z-10 max-w-sm mx-auto space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-white/85">
                <span>Goal {Math.round(stats.dailyGoalMinutes / 60 * 10) / 10}h</span>
                <span className="font-mono tabular-nums">{goalPercent}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${goalPercent}%` }}
                />
              </div>
            </div>

            {/* Quick action row while studying or idle */}
            <div className="relative z-10 mt-5 flex items-center justify-center gap-2.5">
              {activeSession ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenFocus}
                    className="min-h-[38px] px-4 rounded-xl bg-white text-[#1C1917] text-xs font-semibold flex items-center gap-1.5 hover:bg-white/90 transition-colors"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Full clock</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={onStopSession}
                    className="min-h-[38px] px-4 rounded-xl bg-black/30 hover:bg-black/45 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop & save</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenFocus}
                  className="min-h-[36px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Flip Clock & Pomodoro</span>
                </button>
              )}
            </div>
          </div>

          {/* Crisp Hairline Subjects / To-Do Sheet (Classic YPT List Style) */}
          <div className="ypt-surface sm:rounded-3xl border-b sm:border ypt-border study-shadow overflow-hidden">
            {/* Segmented Tab Bar */}
            <div className="flex items-center justify-between border-b ypt-border px-4 sm:px-5">
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => setHomeTab('subjects')}
                  className={`py-3.5 text-sm font-semibold border-b-2 transition-colors ${
                    homeTab === 'subjects'
                      ? 'border-[var(--ypt-accent)] ypt-accent'
                      : 'border-transparent ypt-muted'
                  }`}
                >
                  Subjects ({subjects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHomeTab('tasks')}
                  className={`py-3.5 text-sm font-semibold border-b-2 transition-colors ${
                    homeTab === 'tasks'
                      ? 'border-[var(--ypt-accent)] ypt-accent'
                      : 'border-transparent ypt-muted'
                  }`}
                >
                  To-Do ({doneTaskCount}/{tasks.length})
                </button>
              </div>

              {homeTab === 'subjects' && (
                <button
                  type="button"
                  onClick={() => setShowAddSubject((v) => !v)}
                  className="min-h-[34px] px-2.5 rounded-lg ypt-accent-soft text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              )}
            </div>

            {homeTab === 'subjects' ? (
              <div>
                {/* Compact Active Group Picker Bar */}
                {myGroups.length > 0 && !activeSession && (
                  <div className="px-4 sm:px-5 py-2.5 ypt-surface-soft border-b ypt-border flex items-center justify-between gap-3">
                    <span className="text-[11px] font-medium ypt-muted uppercase tracking-wider shrink-0">
                      Study room
                    </span>
                    <select
                      aria-label="Active study group"
                      value={selectedGroupId}
                      onChange={(e) => void handleDefaultGroupChange(e.target.value)}
                      className="bg-transparent text-xs font-semibold ypt-ink text-right focus:outline-none max-w-[65%] truncate"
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
                    className="p-4 sm:px-5 ypt-surface-soft border-b ypt-border space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={newSubjectName}
                        onChange={(e) => setNewSubjectName(e.target.value)}
                        placeholder="Subject name (e.g., Biology, Polity)"
                        className="flex-1 min-h-[40px] rounded-xl ypt-surface border ypt-border px-3 text-sm ypt-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAddSubject(false)}
                        aria-label="Cancel"
                        className="min-h-[40px] min-w-[40px] rounded-xl ypt-surface ypt-muted flex items-center justify-center border ypt-border"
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
                            className={`h-6 w-6 rounded-full flex items-center justify-center transition-transform ${
                              newSubjectColor === c.hex ? 'scale-110 ring-2 ring-offset-2 ring-[var(--ypt-accent)]' : ''
                            }`}
                            style={{ backgroundColor: c.hex }}
                          >
                            {newSubjectColor === c.hex && <Check className="h-3 w-3 text-white" />}
                          </button>
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={subjectBusy}
                        className="min-h-[36px] px-4 rounded-xl ypt-accent-bg text-xs font-semibold disabled:opacity-60"
                      >
                        {subjectBusy ? 'Adding...' : 'Save subject'}
                      </button>
                    </div>
                    {subjectError && <p className="text-xs text-[#DC2626]">{subjectError}</p>}
                  </form>
                )}

                {/* Iconic YPT Flat Subject Rows */}
                <div className="divide-y ypt-border">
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
                        className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                          isRunningThis ? 'ypt-accent-soft' : ''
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
                            className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-white active:scale-95 transition-all disabled:opacity-60 ${
                              isRunningThis ? 'desk-pulse' : ''
                            }`}
                            style={{ backgroundColor: subject.color }}
                          >
                            {isRunningThis ? (
                              <Square className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-4 w-4 fill-current ml-0.5" />
                            )}
                          </button>

                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold ypt-ink truncate">
                              {subject.name}
                            </p>
                            <p className="text-[11px] ypt-muted mt-0.5">
                              {isRunningThis
                                ? `Started ${formatTimeOfDay(activeSession.startedAt)}`
                                : subject.totalSeconds > 0
                                  ? `Total ${formatDurationShort(subject.totalSeconds)}`
                                  : 'Tap play to start'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`font-mono tabular-nums text-[15px] font-semibold ${
                              isRunningThis ? 'ypt-accent' : 'ypt-ink'
                            }`}
                          >
                            {formatTimerClock(subjectSeconds)}
                          </span>
                          {!isRunningThis && subjects.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteSubject(subject.id)}
                              aria-label={`Delete ${subject.name}`}
                              className="h-8 w-8 rounded-lg flex items-center justify-center ypt-faint hover:text-[#DC2626] transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {subjects.length === 0 && (
                    <div className="py-8 px-4 text-center">
                      <p className="text-xs ypt-muted">Add a subject to start tracking.</p>
                      <button
                        type="button"
                        onClick={() => onStartQuickSession(selectedGroupId || null)}
                        className="mt-3 min-h-[38px] px-4 rounded-xl ypt-accent-bg text-xs font-semibold"
                      >
                        Start quick timer
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* YPT Integrated Daily To-Do Checklist */
              <div className="p-4 sm:p-5 space-y-3">
                <form onSubmit={handleAddTask} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    placeholder="Add today's study target..."
                    className="flex-1 min-h-[40px] rounded-xl ypt-surface-soft border ypt-border px-3 text-sm ypt-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 rounded-xl ypt-accent-bg text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </form>

                {tasks.length === 0 ? (
                  <p className="py-6 text-center text-xs ypt-muted">
                    No tasks for today yet. Add a chapter or mock test target above!
                  </p>
                ) : (
                  <div className="divide-y ypt-border">
                    {tasks.map((task) => (
                      <div key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          {task.done ? (
                            <CheckCircle2 className="h-5 w-5 ypt-accent shrink-0" />
                          ) : (
                            <Circle className="h-5 w-5 ypt-faint shrink-0" />
                          )}
                          <span
                            className={`text-sm truncate ${
                              task.done ? 'line-through ypt-muted' : 'ypt-ink font-medium'
                            }`}
                          >
                            {task.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          aria-label="Delete task"
                          className="h-8 w-8 rounded-lg flex items-center justify-center ypt-faint hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Stats strip + Lit Desk Peers + Groups */}
        <div className="lg:col-span-5 space-y-4">
          {/* Compact 2x2 KPI Summary */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenStats}
              className="ypt-surface rounded-2xl border ypt-border p-4 text-left study-shadow hover:brightness-[0.99] transition-all"
            >
              <p className="text-[11px] font-medium ypt-muted uppercase tracking-wider">This week</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold ypt-ink">
                {formatDurationShort(stats.weeklySeconds + activeElapsedSeconds)}
              </p>
              <p className="mt-0.5 text-[11px] ypt-faint">{stats.weeklySessions} sessions</p>
            </button>

            <button
              type="button"
              onClick={onOpenStats}
              className="ypt-surface rounded-2xl border ypt-border p-4 text-left study-shadow hover:brightness-[0.99] transition-all"
            >
              <p className="text-[11px] font-medium ypt-muted uppercase tracking-wider">Streak</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold ypt-accent flex items-center gap-1">
                <Flame className="h-5 w-5" />
                <span>{stats.currentStreakDays}d</span>
              </p>
              <p className="mt-0.5 text-[11px] ypt-faint">Daily study run</p>
            </button>

            <button
              type="button"
              onClick={onOpenStats}
              className="ypt-surface rounded-2xl border ypt-border p-4 text-left study-shadow hover:brightness-[0.99] transition-all"
            >
              <p className="text-[11px] font-medium ypt-muted uppercase tracking-wider">All time</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold ypt-ink">
                {formatHoursDecimal(stats.totalSeconds + activeElapsedSeconds)}
              </p>
              <p className="mt-0.5 text-[11px] ypt-faint">{stats.totalSessions} total</p>
            </button>

            <button
              type="button"
              onClick={onOpenGroups}
              className="ypt-surface rounded-2xl border ypt-border p-4 text-left study-shadow hover:brightness-[0.99] transition-all"
            >
              <p className="text-[11px] font-medium ypt-muted uppercase tracking-wider">Live peers</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold ypt-ink flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--ypt-accent)] timer-breathe" />
                <span>{livePeers.length}</span>
              </p>
              <p className="mt-0.5 text-[11px] ypt-faint">In your groups</p>
            </button>
          </div>

          {/* Live Studying Peers with Lit Study Desk Icons */}
          <div className="ypt-surface rounded-3xl border ypt-border p-4 sm:p-5 study-shadow">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 ypt-accent" />
                <h2 className="font-display text-sm sm:text-base font-semibold ypt-ink">
                  Studying live now
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenGroups}
                className="text-xs font-semibold ypt-accent flex items-center gap-0.5"
              >
                <span>All</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {livePeers.length === 0 ? (
              <div className="py-5 text-center space-y-1.5">
                <div className="flex justify-center">
                  <StudyDeskIcon isStudying={false} size={52} />
                </div>
                <p className="text-xs font-medium ypt-ink">No friends live right now</p>
                <p className="text-[11px] ypt-muted">
                  Only real students in your groups appear here. Share your group invite code to study together!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {livePeers.slice(0, 6).map((peer) => {
                  const elapsed = Math.max(
                    0,
                    Math.floor((nowMs - new Date(peer.startedAt).getTime()) / 1000)
                  );
                  return (
                    <button
                      key={peer.sessionId}
                      type="button"
                      onClick={() => peer.groupId && onOpenGroupDetail(peer.groupId)}
                      className="ypt-surface-soft rounded-2xl p-2.5 flex flex-col items-center text-center border ypt-border hover:brightness-[0.98] transition-all"
                    >
                      <StudyDeskIcon isStudying color={peer.subjectColor} size={46} />
                      <p className="mt-1.5 text-xs font-semibold ypt-ink truncate max-w-full">
                        {peer.name.split(/\s+/)[0]}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] font-semibold ypt-accent">
                        {formatTimerClock(elapsed)}
                      </p>
                      <p className="text-[10px] ypt-muted truncate max-w-full">{peer.subject}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Study Groups */}
          <div className="ypt-surface rounded-3xl border ypt-border p-4 sm:p-5 study-shadow">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-sm sm:text-base font-semibold ypt-ink">
                Your study groups
              </h2>
              <button
                type="button"
                onClick={onCreateGroup}
                className="min-h-[32px] px-2.5 rounded-lg ypt-accent-soft text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            </div>

            {myGroups.length === 0 ? (
              <div className="py-5 text-center space-y-2.5">
                <p className="text-xs ypt-muted">
                  Create a study room with friends or join using an invite code.
                </p>
                <button
                  type="button"
                  onClick={onOpenGroups}
                  className="min-h-[38px] px-4 rounded-xl ypt-accent-bg text-xs font-semibold"
                >
                  Open groups
                </button>
              </div>
            ) : (
              <div className="divide-y ypt-border">
                {myGroups.slice(0, 4).map((group: GroupSummary) => {
                  const lvl = getGroupLevelInfo(group.totalStudySeconds);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => onOpenGroupDetail(group.id)}
                      className="w-full py-3 first:pt-1 last:pb-1 flex items-center gap-3 text-left hover:opacity-90 transition-opacity"
                    >
                      <GroupEmblem
                        motif={group.iconMotif}
                        totalStudySeconds={group.totalStudySeconds}
                        size={42}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold ypt-ink truncate">{group.name}</p>
                        <p className="text-[11px] ypt-muted flex items-center gap-1.5">
                          <span>{group.memberCount} members</span>
                          <span>·</span>
                          <span className="font-mono">Lv {lvl.level}</span>
                          {group.activeCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="ypt-accent font-semibold inline-flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" />
                                {group.activeCount} live
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 ypt-faint shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* D-Day Editor Modal */}
      {showDDayEditor && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDDay}
            className="w-full max-w-md rounded-3xl ypt-surface border ypt-border p-6 space-y-4 study-shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold ypt-ink">Target Exam D-Day</h3>
              <button
                type="button"
                onClick={() => setShowDDayEditor(false)}
                className="h-9 w-9 rounded-xl ypt-surface-soft flex items-center justify-center ypt-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium ypt-muted mb-1">Exam name</label>
                <input
                  type="text"
                  maxLength={48}
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="e.g., NEET 2027, JEE Main, UPSC"
                  className="w-full min-h-[44px] rounded-xl ypt-surface-soft border ypt-border px-3.5 text-sm ypt-ink focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium ypt-muted mb-1">Exam date</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl ypt-surface-soft border ypt-border px-3.5 text-sm ypt-ink focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDDayEditor(false)}
                className="min-h-[42px] px-4 rounded-xl ypt-surface-soft text-xs font-semibold ypt-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingDDay}
                className="min-h-[42px] px-5 rounded-xl ypt-accent-bg text-xs font-semibold disabled:opacity-60"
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
