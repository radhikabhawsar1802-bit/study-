import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  CATEGORY_LABELS,
  CATEGORY_SHORT_LABELS,
  EDUCATION_CATEGORIES,
  GROUP_ICON_MOTIFS,
  GROUP_LEVELS,
  formatDurationShort,
  formatHoursDecimal,
  formatSessionDate,
  formatTimeOfDay,
  formatTimerClock,
  getGroupLevelInfo,
} from '../lib/studyLevels';
import type {
  EducationCategory,
  GroupDetail,
  GroupIconMotif,
  GroupSummary,
  GroupVisibility,
  StudentPublicProfile,
} from '../types';
import { Avatar } from './Avatar';
import { GroupEmblem } from './GroupEmblem';

interface GroupsViewProps {
  currentUserId: string;
  myGroups: GroupSummary[];
  discoverGroups: GroupSummary[];
  selectedGroupId: string | null;
  nowMs: number;
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
  onSelectGroup: (groupId: string | null) => void;
  onGroupsChanged: () => Promise<void>;
  onStartGroupSession: (groupId: string) => void;
}

export function GroupsView({
  currentUserId,
  myGroups,
  discoverGroups,
  selectedGroupId,
  nowMs,
  showCreateModal,
  onCloseCreateModal,
  onOpenCreateModal,
  onSelectGroup,
  onGroupsChanged,
  onStartGroupSession,
}: GroupsViewProps) {
  const [tab, setTab] = useState<'my' | 'discover'>('my');
  const [detailTab, setDetailTab] = useState<'desk' | 'ranking' | 'manage'>('desk');
  const [rankPeriod, setRankPeriod] = useState<'today' | 'weekly' | 'total'>('today');
  const [categoryFilter, setCategoryFilter] = useState<EducationCategory | 'all'>('all');
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [showJoinCode, setShowJoinCode] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinCodeError, setJoinCodeError] = useState<string | null>(null);
  const [joiningCode, setJoiningCode] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<EducationCategory>('college');
  const [newVisibility, setNewVisibility] = useState<GroupVisibility>('public');
  const [newMotif, setNewMotif] = useState<GroupIconMotif>('lotus');
  const [previewLevel, setPreviewLevel] = useState<number>(3);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteResults, setInviteResults] = useState<StudentPublicProfile[]>([]);
  const [inviteFeedback, setInviteFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [detailBusy, setDetailBusy] = useState(false);

  useEffect(() => {
    if (!selectedGroupId) {
      setGroupDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);
    api
      .getGroup(selectedGroupId)
      .then((res) => {
        if (!cancelled) setGroupDetail(res.group);
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : 'Unable to load group details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGroupId, myGroups]);

  useEffect(() => {
    if (!groupDetail || !groupDetail.isMember) {
      setInviteResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .searchStudents(inviteQuery)
        .then((res) => {
          const memberIds = new Set(groupDetail.members.map((m) => m.id));
          setInviteResults(res.students.filter((s) => !memberIds.has(s.id)));
        })
        .catch(() => setInviteResults([]));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [inviteQuery, groupDetail]);

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await api.createGroup({
        name: newName,
        description: newDesc,
        category: newCategory,
        visibility: newVisibility,
        iconMotif: newMotif,
      });
      setNewName('');
      setNewDesc('');
      setNewVisibility('public');
      setNewMotif('lotus');
      onCloseCreateModal();
      await onGroupsChanged();
      setDetailTab('desk');
      onSelectGroup(res.group.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create study group.');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    setJoinCodeError(null);
    setJoiningCode(true);
    try {
      const res = await api.joinByCode(joinCodeInput);
      setJoinCodeInput('');
      setShowJoinCode(false);
      await onGroupsChanged();
      setDetailTab('desk');
      onSelectGroup(res.group.id);
    } catch (err) {
      setJoinCodeError(err instanceof Error ? err.message : 'Invalid invite code.');
    } finally {
      setJoiningCode(false);
    }
  }

  async function handleJoinPublic(groupId: string) {
    setDetailBusy(true);
    try {
      const res = await api.joinGroup(groupId);
      setGroupDetail(res.group);
      await onGroupsChanged();
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to join group.');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleInviteMember(username: string) {
    if (!groupDetail) return;
    setInviteFeedback(null);
    try {
      const res = await api.addMember(groupDetail.id, username);
      setGroupDetail(res.group);
      setInviteFeedback({ type: 'ok', text: `Added @${username} to the group.` });
      setInviteQuery('');
      await onGroupsChanged();
    } catch (err) {
      setInviteFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not add member.',
      });
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!groupDetail) return;
    setDetailBusy(true);
    try {
      const res = await api.removeMember(groupDetail.id, memberId);
      await onGroupsChanged();
      if (res.left) {
        onSelectGroup(null);
      } else {
        const refreshed = await api.getGroup(groupDetail.id);
        setGroupDetail(refreshed.group);
      }
    } catch (err) {
      setInviteFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action failed.',
      });
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleToggleVisibility() {
    if (!groupDetail || groupDetail.ownerId !== currentUserId) return;
    setDetailBusy(true);
    try {
      const nextVis: GroupVisibility =
        groupDetail.visibility === 'public' ? 'private' : 'public';
      const res = await api.updateGroup(groupDetail.id, { visibility: nextVis });
      setGroupDetail(res.group);
      await onGroupsChanged();
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleRegenerateCode() {
    if (!groupDetail || groupDetail.ownerId !== currentUserId) return;
    setDetailBusy(true);
    try {
      const res = await api.updateGroup(groupDetail.id, { regenerateInviteCode: true });
      setGroupDetail(res.group);
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleCopyInviteCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  }

  // Group Detail View (YPT Classroom Desk Grid + Rankings + Evolving Emblem)
  if (selectedGroupId) {
    if (loadingDetail && !groupDetail) {
      return (
        <div className="rounded-3xl bg-white p-10 study-shadow text-center text-sm text-[#56617C]">
          Loading study room...
        </div>
      );
    }

    if (detailError && !groupDetail) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#4F46E5] min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to groups</span>
          </button>
          <div className="rounded-3xl bg-white p-8 study-shadow text-center">
            <Lock className="h-8 w-8 text-[#7C3AED] mx-auto mb-3" />
            <p className="font-display text-lg font-semibold text-[#141B2D]">
              Access restricted
            </p>
            <p className="mt-1.5 text-sm text-[#56617C] max-w-md mx-auto">{detailError}</p>
          </div>
        </div>
      );
    }

    if (groupDetail) {
      const lvl = getGroupLevelInfo(groupDetail.totalStudySeconds);
      const isOwner = groupDetail.ownerId === currentUserId;

      const getMemberLiveElapsed = (active?: { startedAt: string } | null) =>
        active ? Math.max(0, Math.floor((nowMs - new Date(active.startedAt).getTime()) / 1000)) : 0;

      const rankedMembers = [...groupDetail.members].sort((a, b) => {
        const aVal =
          rankPeriod === 'today'
            ? a.todayStudySeconds + getMemberLiveElapsed(a.activeSession)
            : rankPeriod === 'weekly'
              ? a.weeklyStudySeconds + getMemberLiveElapsed(a.activeSession)
              : a.totalStudySeconds + getMemberLiveElapsed(a.activeSession);
        const bVal =
          rankPeriod === 'today'
            ? b.todayStudySeconds + getMemberLiveElapsed(b.activeSession)
            : rankPeriod === 'weekly'
              ? b.weeklyStudySeconds + getMemberLiveElapsed(b.activeSession)
              : b.totalStudySeconds + getMemberLiveElapsed(b.activeSession);
        return bVal - aVal;
      });

      const maxRankVal = Math.max(
        1,
        ...rankedMembers.map((m) =>
          rankPeriod === 'today'
            ? m.todayStudySeconds + getMemberLiveElapsed(m.activeSession)
            : rankPeriod === 'weekly'
              ? m.weeklyStudySeconds + getMemberLiveElapsed(m.activeSession)
              : m.totalStudySeconds + getMemberLiveElapsed(m.activeSession)
        )
      );

      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelectGroup(null)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#56617C] hover:text-[#141B2D] min-h-[44px]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All groups</span>
            </button>

            <div className="flex items-center gap-2">
              {groupDetail.isMember ? (
                <>
                  <button
                    type="button"
                    onClick={() => onStartGroupSession(groupDetail.id)}
                    className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 study-shadow hover:brightness-105"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Start studying</span>
                  </button>
                  <button
                    type="button"
                    disabled={detailBusy}
                    onClick={() => handleRemoveMember(currentUserId)}
                    aria-label="Leave group"
                    className="min-h-[42px] px-3 rounded-xl bg-[#F0F3FA] text-[#56617C] hover:text-[#DC2626] hover:bg-[#FEE2E2] flex items-center gap-1.5 text-xs font-medium"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Leave</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={detailBusy}
                  onClick={() => handleJoinPublic(groupDetail.id)}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold study-shadow"
                >
                  {detailBusy ? 'Joining...' : 'Join group'}
                </button>
              )}
            </div>
          </div>

          {/* Group Header Card */}
          <section className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <GroupEmblem
                  motif={groupDetail.iconMotif}
                  totalStudySeconds={groupDetail.totalStudySeconds}
                  size={78}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#56617C]">
                    <span className="font-medium text-[#4F46E5]">
                      {groupDetail.visibility === 'private' ? 'Private' : 'Public'}
                    </span>
                    <span className="mx-1.5">·</span>
                    <span>{CATEGORY_LABELS[groupDetail.category]}</span>
                    <span className="mx-1.5">·</span>
                    <span>
                      {groupDetail.memberCount}{' '}
                      {groupDetail.memberCount === 1 ? 'member' : 'members'}
                    </span>
                  </p>
                  <h1 className="mt-0.5 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141B2D] truncate">
                    {groupDetail.name}
                  </h1>
                  {groupDetail.description && (
                    <p className="mt-1 text-xs sm:text-sm text-[#56617C] line-clamp-2">
                      {groupDetail.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#EDF1FA] shrink-0">
                <p className="text-xs text-[#56617C]">
                  Today {formatDurationShort(groupDetail.todayStudySeconds)} · Total
                </p>
                <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#141B2D]">
                  {formatHoursDecimal(groupDetail.totalStudySeconds)}
                </p>
                <p className="text-xs font-medium text-[#4F46E5]">
                  Lv {lvl.level} · {lvl.title}
                </p>
              </div>
            </div>

            {/* Segmented View Tabs (YPT Classroom Desk / Rankings / Manage) */}
            <div className="mt-5 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F0F3FA]">
              <button
                type="button"
                onClick={() => setDetailTab('desk')}
                className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  detailTab === 'desk'
                    ? 'bg-white text-[#141B2D] shadow-sm'
                    : 'text-[#56617C] hover:text-[#141B2D]'
                }`}
              >
                Study desk ({groupDetail.liveMembers.length} live)
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('ranking')}
                className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  detailTab === 'ranking'
                    ? 'bg-white text-[#141B2D] shadow-sm'
                    : 'text-[#56617C] hover:text-[#141B2D]'
                }`}
              >
                Rankings
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('manage')}
                className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  detailTab === 'manage'
                    ? 'bg-white text-[#141B2D] shadow-sm'
                    : 'text-[#56617C] hover:text-[#141B2D]'
                }`}
              >
                Emblem & invite
              </button>
            </div>
          </section>

          {/* TAB 1: YPT-STYLE LIVE CLASSROOM DESK GRID */}
          {detailTab === 'desk' && (
            <section className="rounded-3xl bg-white p-5 sm:p-6 study-shadow">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                    Live study desk
                  </h2>
                  <p className="text-xs text-[#56617C] mt-0.5">
                    Active desks light up automatically with each member&apos;s live timer
                  </p>
                </div>
                {groupDetail.inviteCode && (
                  <button
                    type="button"
                    onClick={() => handleCopyInviteCode(groupDetail.inviteCode!)}
                    className="min-h-[36px] px-3 rounded-xl bg-[#EEF2FF] text-[#4F46E5] text-xs font-mono font-semibold flex items-center gap-1.5"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCode ? 'Copied' : groupDetail.inviteCode}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {groupDetail.members.map((member) => {
                  const activeElapsed = getMemberLiveElapsed(member.activeSession);
                  const todayTotal = member.todayStudySeconds + activeElapsed;
                  const deskColor = member.activeSession?.subjectColor || '#4F46E5';

                  return (
                    <div
                      key={member.id}
                      className={`rounded-2xl p-4 flex flex-col items-center text-center transition-all border ${
                        member.isStudying
                          ? 'bg-gradient-to-b from-[#EEF2FF] to-white border-[#C7D2FE]'
                          : 'bg-[#F8FAFD] border-[#EEF1F8]'
                      }`}
                    >
                      <div className="relative">
                        <Avatar
                          name={member.name}
                          src={member.avatarUrl}
                          size="lg"
                          isStudying={member.isStudying}
                        />
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#141B2D] truncate max-w-full">
                        {member.name.split(/\s+/)[0]}
                      </p>
                      <p className="text-[11px] text-[#6E7891] truncate max-w-full">
                        @{member.username}
                      </p>

                      <p
                        className="mt-2 font-mono tabular-nums text-sm font-semibold"
                        style={{ color: member.isStudying ? deskColor : '#56617C' }}
                      >
                        {formatTimerClock(todayTotal)}
                      </p>

                      {member.isStudying && member.activeSession ? (
                        <div className="mt-1 space-y-0.5 max-w-full">
                          <p
                            className="text-[11px] font-medium truncate"
                            style={{ color: deskColor }}
                          >
                            {member.activeSession.subject}
                          </p>
                          <p className="text-[10px] text-[#6E7891] flex items-center justify-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            <span>{formatTimeOfDay(member.activeSession.startedAt)}</span>
                          </p>
                        </div>
                      ) : (
                        <p className="mt-1 text-[11px] text-[#94A0BA]">Resting</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 2: YPT RANKINGS */}
          {detailTab === 'ranking' && (
            <section className="rounded-3xl bg-white p-5 sm:p-6 study-shadow space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                    Member rankings
                  </h2>
                  <p className="text-xs text-[#56617C]">
                    Real completed study hours inside this group
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0F3FA]">
                  {(['today', 'weekly', 'total'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRankPeriod(key)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-medium capitalize transition-all ${
                        rankPeriod === key
                          ? 'bg-white text-[#141B2D] shadow-sm'
                          : 'text-[#56617C]'
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#EDF1FA]">
                {rankedMembers.map((member, index) => {
                  const val =
                    rankPeriod === 'today'
                      ? member.todayStudySeconds + getMemberLiveElapsed(member.activeSession)
                      : rankPeriod === 'weekly'
                        ? member.weeklyStudySeconds + getMemberLiveElapsed(member.activeSession)
                        : member.totalStudySeconds + getMemberLiveElapsed(member.activeSession);
                  const pct = val > 0 ? Math.max(4, Math.round((val / maxRankVal) * 100)) : 0;

                  return (
                    <div
                      key={member.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex items-center gap-3.5"
                    >
                      <span
                        className={`w-6 text-center font-mono tabular-nums text-sm font-semibold ${
                          index === 0 ? 'text-[#2563EB]' : 'text-[#6E7891]'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <Avatar
                        name={member.name}
                        src={member.avatarUrl}
                        size="sm"
                        isStudying={member.isStudying}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#141B2D] truncate">
                            {member.name}
                          </span>
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#141B2D] shrink-0">
                            {formatDurationShort(val)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EEF2FA] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      {isOwner && member.id !== currentUserId && (
                        <button
                          type="button"
                          disabled={detailBusy}
                          onClick={() => handleRemoveMember(member.id)}
                          aria-label={`Remove ${member.name}`}
                          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 3: EMBLEM EVOLUTION + INVITE + PRIVACY */}
          {detailTab === 'manage' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-7 rounded-3xl bg-white p-5 sm:p-6 study-shadow">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#141B2D]">
                  Emblem evolution roadmap
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5 mb-4">
                  {lvl.nextLevel
                    ? `${lvl.hoursToNext.toFixed(1)}h more to unlock Level ${lvl.nextLevel.level} (${lvl.nextLevel.title})`
                    : 'Highest emblem tier unlocked'}
                </p>
                <div className="h-2.5 w-full rounded-full bg-[#EEF2FA] overflow-hidden mb-5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]"
                    style={{ width: `${lvl.progressPercent}%` }}
                  />
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {GROUP_LEVELS.map((tier) => {
                    const unlocked = lvl.level >= tier.level;
                    return (
                      <div
                        key={tier.level}
                        className={`flex flex-col items-center text-center rounded-2xl p-2 sm:p-3 ${
                          unlocked ? 'bg-[#F5F7FF]' : 'opacity-50'
                        }`}
                      >
                        <GroupEmblem
                          motif={groupDetail.iconMotif}
                          totalStudySeconds={tier.minHours * 3600}
                          forceLevel={tier.level}
                          size={40}
                        />
                        <span className="mt-1.5 text-[11px] font-semibold text-[#141B2D]">
                          Lv {tier.level}
                        </span>
                        <span className="text-[10px] text-[#56617C] truncate max-w-full">
                          {tier.title} · {tier.minHours}h
                        </span>
                      </div>
                    );
                  })}
                </div>

                {groupDetail.recentSessions.length > 0 && (
                  <div className="mt-6 pt-5 border-t border-[#EDF1FA]">
                    <h3 className="font-display text-sm font-semibold text-[#141B2D] mb-3">
                      Recent group sessions
                    </h3>
                    <div className="divide-y divide-[#EDF1FA]">
                      {groupDetail.recentSessions.slice(0, 6).map((ses) => (
                        <div
                          key={ses.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#141B2D] truncate">
                              {ses.userName} · {ses.subject}
                            </p>
                            <p className="text-[11px] text-[#6E7891]">
                              {formatSessionDate(ses.startedAt)} · {formatTimeOfDay(ses.startedAt)}–
                              {formatTimeOfDay(ses.endedAt)}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5] shrink-0">
                            {formatDurationShort(ses.durationSeconds)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {groupDetail.isMember && (
                <section className="lg:col-span-5 rounded-3xl bg-white p-5 sm:p-6 study-shadow space-y-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#141B2D]">
                      Invite members
                    </h2>
                    <p className="text-xs text-[#56617C] mt-0.5">
                      Share your invite code or add students by username
                    </p>
                  </div>

                  {groupDetail.inviteCode && (
                    <div className="rounded-2xl bg-[#F4F6FD] p-3.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#56617C]">Invite code</p>
                        <p className="font-mono tabular-nums text-base font-semibold tracking-wider text-[#141B2D]">
                          {groupDetail.inviteCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyInviteCode(groupDetail.inviteCode!)}
                          className="min-h-[38px] px-3 rounded-xl bg-white text-xs font-semibold text-[#141B2D] flex items-center gap-1.5 shadow-sm"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#2563EB]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            disabled={detailBusy}
                            onClick={handleRegenerateCode}
                            aria-label="Regenerate invite code"
                            className="min-h-[38px] min-w-[38px] rounded-xl bg-white text-[#56617C] flex items-center justify-center shadow-sm"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="relative">
                    <Search className="h-4 w-4 text-[#8591AC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={inviteQuery}
                      onChange={(e) => setInviteQuery(e.target.value)}
                      placeholder="Search name or @username"
                      className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] pl-10 pr-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>

                  {inviteFeedback && (
                    <p
                      className={`text-xs font-medium ${
                        inviteFeedback.type === 'ok' ? 'text-[#2563EB]' : 'text-[#DC2626]'
                      }`}
                    >
                      {inviteFeedback.text}
                    </p>
                  )}

                  {inviteResults.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {inviteResults.map((student) => (
                        <div
                          key={student.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F9FC] p-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={student.name} src={student.avatarUrl} size="xs" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#141B2D] truncate">
                                {student.name}
                              </p>
                              <p className="text-[11px] text-[#6E7891] truncate">
                                @{student.username}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleInviteMember(student.username)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#EEF2FF] text-[#4F46E5] text-xs font-semibold flex items-center gap-1"
                          >
                            <UserPlus className="h-3 w-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && (
                    <div className="pt-3 border-t border-[#EDF1FA] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#141B2D]">Group privacy</p>
                        <p className="text-[11px] text-[#6E7891]">
                          {groupDetail.visibility === 'private'
                            ? 'Invite-only private room'
                            : 'Visible in public discovery'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={detailBusy}
                        onClick={handleToggleVisibility}
                        className="min-h-[38px] px-3 rounded-xl border border-[#DCE2F0] text-xs font-semibold text-[#141B2D] flex items-center gap-1.5"
                      >
                        {groupDetail.visibility === 'private' ? (
                          <>
                            <Lock className="h-3.5 w-3.5 text-[#7C3AED]" />
                            <span>Private</span>
                          </>
                        ) : (
                          <>
                            <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>Public</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      );
    }
  }

  // Main Groups Directory
  const sourceList = tab === 'my' ? myGroups : discoverGroups;
  const filteredGroups = sourceList.filter((g) =>
    categoryFilter === 'all' ? true : g.category === categoryFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#141B2D]">
            Study groups
          </h1>
          <p className="text-sm text-[#56617C] mt-0.5">
            Live study desks, daily rankings, and evolving emblems for real study circles
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowJoinCode((v) => !v);
              setJoinCodeError(null);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DCE2F0] text-sm font-medium text-[#141B2D] flex items-center gap-2"
          >
            <KeyRound className="h-4 w-4 text-[#4F46E5]" />
            <span>Join code</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold study-shadow flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create group</span>
          </button>
        </div>
      </div>

      {showJoinCode && (
        <form
          onSubmit={handleJoinByCode}
          className="rounded-2xl bg-white p-4 sm:p-5 study-shadow flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex-1 min-w-0">
            <input
              type="text"
              required
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder="Enter invite code (e.g. ABCD-1234)"
              className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 font-mono text-sm uppercase tracking-wider text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
            />
            {joinCodeError && <p className="mt-1.5 text-xs text-[#DC2626]">{joinCodeError}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={joiningCode}
              className="min-h-[44px] px-5 rounded-xl bg-[#141B2D] text-white text-sm font-semibold disabled:opacity-60"
            >
              {joiningCode ? 'Joining...' : 'Join group'}
            </button>
            <button
              type="button"
              onClick={() => setShowJoinCode(false)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F0F3FA] text-[#56617C] flex items-center justify-center"
              aria-label="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#ECEFF7] self-start">
          <button
            type="button"
            onClick={() => setTab('my')}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-all ${
              tab === 'my' ? 'bg-white text-[#141B2D] shadow-sm' : 'text-[#56617C]'
            }`}
          >
            My groups ({myGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-all ${
              tab === 'discover' ? 'bg-white text-[#141B2D] shadow-sm' : 'text-[#56617C]'
            }`}
          >
            Discover public ({discoverGroups.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
              categoryFilter === 'all' ? 'bg-[#141B2D] text-white' : 'bg-white text-[#56617C]'
            }`}
          >
            All
          </button>
          {EDUCATION_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id ? 'bg-[#141B2D] text-white' : 'bg-white text-[#56617C]'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 study-shadow text-center">
          <Users className="h-9 w-9 text-[#94A3B8] mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-[#141B2D]">
            {tab === 'my' ? 'Create your first study group' : 'No public groups yet'}
          </p>
          <p className="mt-1 text-sm text-[#56617C] max-w-sm mx-auto">
            Every group starts fresh with real members and real study hours. Create one and share
            the invite code with friends.
          </p>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold"
          >
            Create a group
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {filteredGroups.map((group) => {
            const lvl = getGroupLevelInfo(group.totalStudySeconds);
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setDetailTab('desk');
                  onSelectGroup(group.id);
                }}
                className="group rounded-3xl bg-white p-5 sm:p-6 study-shadow text-left hover:-translate-y-0.5 hover:ring-1 hover:ring-[#C7D2FE] transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <GroupEmblem
                      motif={group.iconMotif}
                      totalStudySeconds={group.totalStudySeconds}
                      size={60}
                    />
                    <div className="text-right">
                      <span className="text-xs font-semibold text-[#4F46E5] tabular-nums">
                        Lv {lvl.level} · {lvl.title}
                      </span>
                      <p className="text-[11px] text-[#6E7891] mt-0.5 flex items-center justify-end gap-1">
                        {group.visibility === 'private' ? (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Private</span>
                          </>
                        ) : (
                          <>
                            <Globe className="h-3 w-3" />
                            <span>Public</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[#141B2D] group-hover:text-[#2563EB]">
                    {group.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#56617C] line-clamp-2 min-h-[2rem]">
                    {group.description || 'A quiet study room for daily consistency.'}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#F0F3FA]">
                  <div className="flex items-center justify-between text-xs text-[#56617C]">
                    <span>
                      {CATEGORY_SHORT_LABELS[group.category]} · {group.memberCount}{' '}
                      {group.memberCount === 1 ? 'member' : 'members'}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#141B2D]">
                      {formatHoursDecimal(group.totalStudySeconds)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#EEF2FA] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED]"
                      style={{ width: `${lvl.progressPercent}%` }}
                    />
                  </div>
                  {group.activeCount > 0 && (
                    <p className="text-[11px] font-medium text-[#2563EB]">
                      {group.activeCount} studying right now
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 sm:p-7 study-shadow-lg">
            <div className="w-10 h-1.5 bg-[#DCE2F0] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#141B2D]">
                  Create study group
                </h2>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Choose an emblem that evolves with real study hours
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseCreateModal}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F0F3FA] text-[#56617C] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#F3F6FF] via-[#F7F3FF] to-white border border-[#E5E9F6] p-4 mb-5 flex items-center gap-4">
              <GroupEmblem motif={newMotif} totalStudySeconds={0} forceLevel={previewLevel} size={74} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#4F46E5]">
                  Preview: Level {previewLevel} · {GROUP_LEVELS[previewLevel - 1].title}
                </p>
                <p className="text-[11px] text-[#56617C] mt-0.5">
                  {GROUP_LEVELS[previewLevel - 1].tagline}
                </p>
                <div className="mt-2.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((lvlNum) => (
                    <button
                      key={lvlNum}
                      type="button"
                      onClick={() => setPreviewLevel(lvlNum)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium ${
                        previewLevel === lvlNum ? 'bg-[#4F46E5] text-white' : 'bg-white text-[#56617C]'
                      }`}
                    >
                      L{lvlNum}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {createError && (
              <div className="mb-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs text-[#991B1B]">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#3C465E] mb-1.5">Group name</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={60}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., NEET 2027 Morning Batch"
                  className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C465E] mb-1.5">Description</label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What are you preparing for together?"
                  className="w-full rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] p-3 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#3C465E] mb-1.5">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as EducationCategory)}
                    className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3 text-sm text-[#141B2D]"
                  >
                    {EDUCATION_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="block text-xs font-medium text-[#3C465E] mb-1.5">Privacy</span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F0F3FA] min-h-[44px]">
                    <button
                      type="button"
                      onClick={() => setNewVisibility('public')}
                      className={`rounded-lg text-xs font-medium flex items-center justify-center gap-1 ${
                        newVisibility === 'public' ? 'bg-white text-[#141B2D] shadow-sm' : 'text-[#56617C]'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>Public</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewVisibility('private')}
                      className={`rounded-lg text-xs font-medium flex items-center justify-center gap-1 ${
                        newVisibility === 'private' ? 'bg-white text-[#141B2D] shadow-sm' : 'text-[#56617C]'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Private</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#3C465E] mb-2">
                  Select emblem motif
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {GROUP_ICON_MOTIFS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNewMotif(item.id)}
                      className={`rounded-xl border p-2 flex flex-col items-center gap-1 ${
                        newMotif === item.id
                          ? 'border-[#4F46E5] bg-[#EEF2FF]'
                          : 'border-[#E3E8F4] bg-white'
                      }`}
                    >
                      <GroupEmblem
                        motif={item.id}
                        totalStudySeconds={0}
                        forceLevel={previewLevel}
                        size={34}
                      />
                      <span className="text-[10px] font-medium text-[#3C465E] truncate max-w-full">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold disabled:opacity-60"
              >
                {creating ? 'Creating group...' : 'Create study group'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
