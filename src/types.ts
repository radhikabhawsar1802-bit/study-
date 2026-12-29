export type EducationCategory =
  | 'school'
  | 'college'
  | 'competitive_exams'
  | 'skills';

export type GroupVisibility = 'public' | 'private';

export type GroupIconMotif =
  | 'lotus'
  | 'compass'
  | 'atom'
  | 'lantern'
  | 'tree'
  | 'crystal'
  | 'orbit'
  | 'owl';

export interface SubjectItem {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface SubjectWithToday extends SubjectItem {
  todaySeconds: number;
  totalSeconds: number;
  sessionCount: number;
}

export interface StudentPublicProfile {
  id: string;
  name: string;
  username: string;
  avatarUrl: string;
  category: EducationCategory;
  bio: string;
}

export interface StudentPrivateProfile extends StudentPublicProfile {
  email: string;
  showLiveStatus: boolean;
  dailyGoalMinutes: number;
  examTitle: string;
  examDate: string;
  defaultGroupId: string | null;
  createdAt: string;
}

export interface LiveMemberSession {
  sessionId: string;
  userId: string;
  name: string;
  username: string;
  avatarUrl: string;
  category: EducationCategory;
  groupId: string | null;
  groupName: string;
  subjectId: string | null;
  subject: string;
  subjectColor: string;
  startedAt: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string;
  category: EducationCategory;
  visibility: GroupVisibility;
  iconMotif: GroupIconMotif;
  ownerId: string;
  memberCount: number;
  totalStudySeconds: number;
  todayStudySeconds: number;
  activeCount: number;
  isMember: boolean;
  role: 'owner' | 'member' | null;
  createdAt: string;
}

export interface GroupMemberStat {
  id: string;
  name: string;
  username: string;
  avatarUrl: string;
  category: EducationCategory;
  role: 'owner' | 'member';
  joinedAt: string;
  todayStudySeconds: number;
  totalStudySeconds: number;
  weeklyStudySeconds: number;
  sessionCount: number;
  isStudying: boolean;
  activeSession?: {
    sessionId: string;
    startedAt: string;
    subject: string;
    subjectColor: string;
  } | null;
}

export interface StudySessionRecord {
  id: string;
  userId: string;
  userName?: string;
  userUsername?: string;
  userAvatarUrl?: string;
  groupId: string | null;
  groupName: string;
  subjectId?: string | null;
  subject: string;
  subjectColor?: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
}

export interface GroupDetail extends GroupSummary {
  inviteCode?: string;
  members: GroupMemberStat[];
  liveMembers: LiveMemberSession[];
  recentSessions: StudySessionRecord[];
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  seconds: number;
}

export interface TimelineBlock {
  sessionId: string;
  subject: string;
  subjectColor: string;
  hour: number;
  startMinute: number;
  endMinute: number;
}

export interface SubjectBreakdownItem {
  subject: string;
  subjectColor: string;
  seconds: number;
  sessions: number;
}

export interface PeriodStats {
  dailySeconds: number;
  weeklySeconds: number;
  monthlySeconds: number;
  totalSeconds: number;
  dailySessions: number;
  weeklySessions: number;
  monthlySessions: number;
  totalSessions: number;
  currentStreakDays: number;
  dailyGoalMinutes: number;
}

export interface DashboardPayload {
  user: StudentPrivateProfile;
  stats: PeriodStats;
  subjects: SubjectWithToday[];
  activeSession: LiveMemberSession | null;
  myGroups: GroupSummary[];
  discoverGroups: GroupSummary[];
  livePeers: LiveMemberSession[];
  weeklySeries: DailySeriesPoint[];
  recentSessions: StudySessionRecord[];
}

export interface SessionsStatsPayload {
  stats: PeriodStats;
  dailySeries: DailySeriesPoint[];
  weeklySeries: DailySeriesPoint[];
  monthlySeries: DailySeriesPoint[];
  todayBlocks: TimelineBlock[];
  subjectBreakdown: SubjectBreakdownItem[];
  groupBreakdown: Array<{
    groupId: string | null;
    groupName: string;
    seconds: number;
    sessions: number;
  }>;
  sessions: StudySessionRecord[];
}
