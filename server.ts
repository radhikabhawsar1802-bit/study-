import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

type EducationCategory = 'school' | 'college' | 'competitive_exams' | 'skills';
type GroupVisibility = 'public' | 'private';
type GroupIconMotif =
  | 'lotus'
  | 'compass'
  | 'atom'
  | 'lantern'
  | 'tree'
  | 'crystal'
  | 'orbit'
  | 'owl';

interface StoredUser {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  avatarUrl: string;
  category: EducationCategory;
  bio: string;
  showLiveStatus: boolean;
  dailyGoalMinutes: number;
  createdAt: string;
  isCommunityProfile?: boolean;
}

interface StoredGroupMember {
  userId: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

interface StoredGroup {
  id: string;
  name: string;
  description: string;
  category: EducationCategory;
  visibility: GroupVisibility;
  iconMotif: GroupIconMotif;
  ownerId: string;
  inviteCode: string;
  baseStudySeconds: number;
  members: StoredGroupMember[];
  createdAt: string;
}

interface StoredActiveSession {
  id: string;
  userId: string;
  groupId: string | null;
  subject: string;
  startedAt: string;
}

interface StoredCompletedSession {
  id: string;
  userId: string;
  groupId: string | null;
  subject: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
}

interface DatabaseSchema {
  version: number;
  users: StoredUser[];
  groups: StoredGroup[];
  activeSessions: StoredActiveSession[];
  completedSessions: StoredCompletedSession[];
}

interface AuthedRequest extends Request {
  user?: StoredUser;
}

const VALID_CATEGORIES = new Set<EducationCategory>([
  'school',
  'college',
  'competitive_exams',
  'skills',
]);
const VALID_VISIBILITIES = new Set<GroupVisibility>(['public', 'private']);
const VALID_MOTIFS = new Set<GroupIconMotif>([
  'lotus',
  'compass',
  'atom',
  'lantern',
  'tree',
  'crystal',
  'orbit',
  'owl',
]);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'studysphere.json');
const AVATAR_DIR = path.join(DATA_DIR, 'avatars');
const SESSION_COOKIE_NAME = 'studysphere_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

// Ephemeral in-memory fallback when SESSION_SECRET env var isn't supplied
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_AVATARS = new Set([
  '/src/assets/images/avatar_student_1_1798548192203.jpg',
  '/src/assets/images/avatar_student_2_1798548192359.jpg',
  '/src/assets/images/avatar_student_3_1798548192226.jpg',
  '/src/assets/images/avatar_student_4_1798548193283.jpg',
]);

function ensureDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(AVATAR_DIR, { recursive: true });
}

function hashPassword(password: string, existingSalt?: string) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function signToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(res: Response, token: string) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function createInitialSeed(): DatabaseSchema {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number, hourOffset = 14) => {
    const dt = new Date(now - d * 24 * 3600 * 1000);
    dt.setHours(hourOffset, 0, 0, 0);
    return dt.toISOString();
  };

  // Unreachable random passwords for community showcase peers
  const mkLockedPass = () => hashPassword(crypto.randomBytes(32).toString('hex'));

  const u1 = mkLockedPass();
  const u2 = mkLockedPass();
  const u3 = mkLockedPass();
  const u4 = mkLockedPass();

  const users: StoredUser[] = [
    {
      id: 'usr_maya_seed',
      name: 'Maya Patel',
      username: 'mayapatel',
      email: 'maya.seed@studysphere.local',
      passwordHash: u1.hash,
      passwordSalt: u1.salt,
      avatarUrl: '/src/assets/images/avatar_student_1_1798548192203.jpg',
      category: 'competitive_exams',
      bio: 'Preparing for medical entrance exams with calm daily Pomodoro blocks.',
      showLiveStatus: true,
      dailyGoalMinutes: 240,
      createdAt: daysAgo(45),
      isCommunityProfile: true,
    },
    {
      id: 'usr_daniel_seed',
      name: 'Daniel Chen',
      username: 'danielchen',
      email: 'daniel.seed@studysphere.local',
      passwordHash: u2.hash,
      passwordSalt: u2.salt,
      avatarUrl: '/src/assets/images/avatar_student_2_1798548192359.jpg',
      category: 'college',
      bio: 'Applied math junior studying calculus, probability, and linear algebra.',
      showLiveStatus: true,
      dailyGoalMinutes: 180,
      createdAt: daysAgo(38),
      isCommunityProfile: true,
    },
    {
      id: 'usr_elena_seed',
      name: 'Elena Brooks',
      username: 'elenabrooks',
      email: 'elena.seed@studysphere.local',
      passwordHash: u3.hash,
      passwordSalt: u3.salt,
      avatarUrl: '/src/assets/images/avatar_student_3_1798548192226.jpg',
      category: 'competitive_exams',
      bio: 'Focused on organic chemistry, biology revision, and steady evening reviews.',
      showLiveStatus: true,
      dailyGoalMinutes: 210,
      createdAt: daysAgo(52),
      isCommunityProfile: true,
    },
    {
      id: 'usr_rohan_seed',
      name: 'Rohan Sharma',
      username: 'rohansharma',
      email: 'rohan.seed@studysphere.local',
      passwordHash: u4.hash,
      passwordSalt: u4.salt,
      avatarUrl: '/src/assets/images/avatar_student_4_1798548193283.jpg',
      category: 'skills',
      bio: 'Learning algorithms, systems design, and full-stack TypeScript.',
      showLiveStatus: true,
      dailyGoalMinutes: 150,
      createdAt: daysAgo(29),
      isCommunityProfile: true,
    },
  ];

  const groups: StoredGroup[] = [
    {
      id: 'grp_med_circle',
      name: 'Calm Med Prep Circle',
      description:
        'A quiet accountability room for biology, organic chemistry, and anatomy revision.',
      category: 'competitive_exams',
      visibility: 'public',
      iconMotif: 'lotus',
      ownerId: 'usr_maya_seed',
      inviteCode: 'LOTU-4829',
      baseStudySeconds: 108 * 3600,
      members: [
        { userId: 'usr_maya_seed', role: 'owner', joinedAt: daysAgo(45) },
        { userId: 'usr_elena_seed', role: 'member', joinedAt: daysAgo(40) },
      ],
      createdAt: daysAgo(45),
    },
    {
      id: 'grp_math_atelier',
      name: 'Calculus & Proof Atelier',
      description:
        'Collaborative silent study sessions for college mathematics, physics, and problem sets.',
      category: 'college',
      visibility: 'public',
      iconMotif: 'compass',
      ownerId: 'usr_daniel_seed',
      inviteCode: 'MATH-7315',
      baseStudySeconds: 38 * 3600,
      members: [
        { userId: 'usr_daniel_seed', role: 'owner', joinedAt: daysAgo(38) },
        { userId: 'usr_rohan_seed', role: 'member', joinedAt: daysAgo(24) },
      ],
      createdAt: daysAgo(38),
    },
    {
      id: 'grp_cs_studio',
      name: 'Algorithms & Code Lab',
      description:
        'Build consistency with data structures, systems reading, and project sprints.',
      category: 'skills',
      visibility: 'public',
      iconMotif: 'atom',
      ownerId: 'usr_rohan_seed',
      inviteCode: 'CODE-6190',
      baseStudySeconds: 11 * 3600 + 20 * 60,
      members: [
        { userId: 'usr_rohan_seed', role: 'owner', joinedAt: daysAgo(29) },
        { userId: 'usr_daniel_seed', role: 'member', joinedAt: daysAgo(19) },
      ],
      createdAt: daysAgo(29),
    },
    {
      id: 'grp_school_lantern',
      name: 'Morning Revision Room',
      description:
        'Peaceful early-morning school class revision across sciences, literature, and history.',
      category: 'school',
      visibility: 'public',
      iconMotif: 'lantern',
      ownerId: 'usr_elena_seed',
      inviteCode: 'DAWN-3054',
      baseStudySeconds: 3 * 3600 + 40 * 60,
      members: [
        { userId: 'usr_elena_seed', role: 'owner', joinedAt: daysAgo(20) },
        { userId: 'usr_maya_seed', role: 'member', joinedAt: daysAgo(16) },
      ],
      createdAt: daysAgo(20),
    },
  ];

  const completedSessions: StoredCompletedSession[] = [
    {
      id: 'ses_seed_1',
      userId: 'usr_maya_seed',
      groupId: 'grp_med_circle',
      subject: 'Neuroanatomy flashcards',
      startedAt: daysAgo(1, 9),
      endedAt: daysAgo(1, 11),
      durationSeconds: 7200,
    },
    {
      id: 'ses_seed_2',
      userId: 'usr_elena_seed',
      groupId: 'grp_med_circle',
      subject: 'Organic reaction mechanisms',
      startedAt: daysAgo(1, 18),
      endedAt: daysAgo(1, 20),
      durationSeconds: 7200,
    },
    {
      id: 'ses_seed_3',
      userId: 'usr_maya_seed',
      groupId: 'grp_med_circle',
      subject: 'Cell physiology practice set',
      startedAt: daysAgo(2, 14),
      endedAt: daysAgo(2, 17),
      durationSeconds: 10800,
    },
    {
      id: 'ses_seed_4',
      userId: 'usr_daniel_seed',
      groupId: 'grp_math_atelier',
      subject: 'Eigenvalues & spectral theorem',
      startedAt: daysAgo(1, 15),
      endedAt: daysAgo(1, 17),
      durationSeconds: 7200,
    },
    {
      id: 'ses_seed_5',
      userId: 'usr_rohan_seed',
      groupId: 'grp_math_atelier',
      subject: 'Discrete probability proofs',
      startedAt: daysAgo(2, 10),
      endedAt: daysAgo(2, 12),
      durationSeconds: 7200,
    },
    {
      id: 'ses_seed_6',
      userId: 'usr_rohan_seed',
      groupId: 'grp_cs_studio',
      subject: 'Graph traversal practice',
      startedAt: daysAgo(1, 11),
      endedAt: daysAgo(1, 13),
      durationSeconds: 5400,
    },
    {
      id: 'ses_seed_7',
      userId: 'usr_daniel_seed',
      groupId: 'grp_cs_studio',
      subject: 'Dynamic programming notes',
      startedAt: daysAgo(3, 19),
      endedAt: daysAgo(3, 21),
      durationSeconds: 6000,
    },
    {
      id: 'ses_seed_8',
      userId: 'usr_elena_seed',
      groupId: 'grp_school_lantern',
      subject: 'Morning reading summary',
      startedAt: daysAgo(1, 7),
      endedAt: daysAgo(1, 8),
      durationSeconds: 3600,
    },
  ];

  // Live peers actively studying so groups feel alive right away
  const activeSessions: StoredActiveSession[] = [
    {
      id: 'act_seed_maya',
      userId: 'usr_maya_seed',
      groupId: 'grp_med_circle',
      subject: 'Cardiology chapter review',
      startedAt: hoursAgo(0.72),
    },
    {
      id: 'act_seed_daniel',
      userId: 'usr_daniel_seed',
      groupId: 'grp_math_atelier',
      subject: 'Multivariable integrals',
      startedAt: hoursAgo(0.41),
    },
  ];

  return {
    version: 1,
    users,
    groups,
    activeSessions,
    completedSessions,
  };
}

let db: DatabaseSchema = loadDatabase();

function loadDatabase(): DatabaseSchema {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialSeed();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (
      !parsed ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.groups) ||
      !Array.isArray(parsed.activeSessions) ||
      !Array.isArray(parsed.completedSessions)
    ) {
      throw new Error('Malformed DB');
    }
    return parsed;
  } catch {
    const initial = createInitialSeed();
    saveDatabase(initial);
    return initial;
  }
}

function saveDatabase(data: DatabaseSchema = db) {
  ensureDirectories();
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

// SSE client registry for real-time updates
interface SseClient {
  id: string;
  userId: string;
  res: Response;
}

const sseClients = new Map<string, SseClient>();

function broadcastEvent(
  eventName: string,
  payload: Record<string, unknown>,
  targetUserIds?: Set<string>
) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [id, client] of sseClients) {
    if (targetUserIds && !targetUserIds.has(client.userId)) continue;
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(id);
    }
  }
}

function getGroupAudience(group: StoredGroup | null): Set<string> | undefined {
  if (!group) return undefined;
  if (group.visibility === 'public') return undefined; // all authenticated users
  return new Set(group.members.map((m) => m.userId));
}

// Basic sliding-window auth rate limiter
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    authAttempts.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (entry.count >= 25) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }
  entry.count += 1;
  next();
}

function toPublicProfile(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    avatarUrl: user.avatarUrl,
    category: user.category,
    bio: user.bio,
  };
}

function toPrivateProfile(user: StoredUser) {
  return {
    ...toPublicProfile(user),
    email: user.email,
    showLiveStatus: user.showLiveStatus,
    dailyGoalMinutes: user.dailyGoalMinutes,
    createdAt: user.createdAt,
  };
}

function isSafeAvatarUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/api/avatars/') && /^\/api\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(url)) {
    return true;
  }
  if (DEFAULT_AVATARS.has(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_.]{3,24}$/.test(username);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function getGroupTotalSeconds(group: StoredGroup): number {
  const recorded = db.completedSessions
    .filter((s) => s.groupId === group.id)
    .reduce((sum, s) => sum + s.durationSeconds, 0);
  return group.baseStudySeconds + recorded;
}

function toGroupSummary(group: StoredGroup, viewerId: string) {
  const member = group.members.find((m) => m.userId === viewerId);
  const activeCount = db.activeSessions.filter((s) => {
    if (s.groupId !== group.id) return false;
    const u = db.users.find((user) => user.id === s.userId);
    if (!u) return false;
    if (!u.showLiveStatus && s.userId !== viewerId) return false;
    return true;
  }).length;

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    category: group.category,
    visibility: group.visibility,
    iconMotif: group.iconMotif,
    ownerId: group.ownerId,
    memberCount: group.members.length,
    totalStudySeconds: getGroupTotalSeconds(group),
    activeCount,
    isMember: Boolean(member),
    role: member ? member.role : null,
    createdAt: group.createdAt,
  };
}

function toLiveMemberSession(active: StoredActiveSession) {
  const user = db.users.find((u) => u.id === active.userId);
  if (!user) return null;
  const group = active.groupId
    ? db.groups.find((g) => g.id === active.groupId)
    : null;
  return {
    sessionId: active.id,
    userId: user.id,
    name: user.name,
    username: user.username,
    avatarUrl: user.avatarUrl,
    category: user.category,
    groupId: active.groupId,
    groupName: group ? group.name : 'Solo Focus',
    subject: active.subject,
    startedAt: active.startedAt,
  };
}

function toGroupDetail(group: StoredGroup, viewerId: string) {
  const summary = toGroupSummary(group, viewerId);
  const weekCutoff = Date.now() - 7 * 24 * 3600 * 1000;

  const groupSessions = db.completedSessions
    .filter((s) => s.groupId === group.id)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  const members = group.members
    .map((m) => {
      const user = db.users.find((u) => u.id === m.userId);
      if (!user) return null;
      const memberSessions = groupSessions.filter((s) => s.userId === m.userId);
      const totalStudySeconds = memberSessions.reduce(
        (sum, s) => sum + s.durationSeconds,
        0
      );
      const weeklyStudySeconds = memberSessions
        .filter((s) => new Date(s.startedAt).getTime() >= weekCutoff)
        .reduce((sum, s) => sum + s.durationSeconds, 0);

      const active = db.activeSessions.find(
        (a) =>
          a.userId === m.userId &&
          a.groupId === group.id &&
          (user.showLiveStatus || user.id === viewerId)
      );

      return {
        id: user.id,
        name: user.name,
        username: user.username,
        avatarUrl: user.avatarUrl,
        category: user.category,
        role: m.role,
        joinedAt: m.joinedAt,
        totalStudySeconds,
        weeklyStudySeconds,
        sessionCount: memberSessions.length,
        isStudying: Boolean(active),
        activeSession: active
          ? {
              sessionId: active.id,
              startedAt: active.startedAt,
              subject: active.subject,
            }
          : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => {
      if (a.isStudying !== b.isStudying) return a.isStudying ? -1 : 1;
      return b.totalStudySeconds - a.totalStudySeconds;
    });

  const liveMembers = db.activeSessions
    .filter((a) => a.groupId === group.id)
    .filter((a) => {
      const u = db.users.find((usr) => usr.id === a.userId);
      if (!u) return false;
      return u.showLiveStatus || u.id === viewerId;
    })
    .map(toLiveMemberSession)
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const recentSessions = groupSessions.slice(0, 20).map((s) => {
    const u = db.users.find((usr) => usr.id === s.userId);
    return {
      ...s,
      userName: u?.name || 'Student',
      userUsername: u?.username || 'student',
      userAvatarUrl: u?.avatarUrl || '',
      groupName: group.name,
    };
  });

  return {
    ...summary,
    inviteCode: summary.isMember ? group.inviteCode : undefined,
    members,
    liveMembers,
    recentSessions,
  };
}

function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeUserStats(user: StoredUser) {
  const userSessions = db.completedSessions
    .filter((s) => s.userId === user.id)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  const now = new Date();
  const todayKey = getLocalDayKey(now);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(now);
  monthStart.setDate(now.getDate() - 29);
  monthStart.setHours(0, 0, 0, 0);

  let dailySeconds = 0;
  let dailySessions = 0;
  let weeklySeconds = 0;
  let weeklySessions = 0;
  let monthlySeconds = 0;
  let monthlySessions = 0;
  let totalSeconds = 0;

  const activeDayKeys = new Set<string>();

  for (const s of userSessions) {
    const dt = new Date(s.startedAt);
    const key = getLocalDayKey(dt);
    activeDayKeys.add(key);
    totalSeconds += s.durationSeconds;
    if (key === todayKey) {
      dailySeconds += s.durationSeconds;
      dailySessions += 1;
    }
    if (dt >= weekStart) {
      weeklySeconds += s.durationSeconds;
      weeklySessions += 1;
    }
    if (dt >= monthStart) {
      monthlySeconds += s.durationSeconds;
      monthlySessions += 1;
    }
  }

  // Compute current streak
  let currentStreakDays = 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  if (!activeDayKeys.has(getLocalDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDayKeys.has(getLocalDayKey(cursor))) {
    currentStreakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Series builders
  const weeklySeries = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(now);
    dt.setDate(now.getDate() - (6 - i));
    const key = getLocalDayKey(dt);
    const seconds = userSessions
      .filter((s) => getLocalDayKey(new Date(s.startedAt)) === key)
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    return {
      date: key,
      label: dt.toLocaleDateString([], { weekday: 'short' }),
      seconds,
    };
  });

  // Daily breakdown: 6 four-hour blocks for today
  const dailySeries = Array.from({ length: 6 }, (_, i) => {
    const startHour = i * 4;
    const endHour = startHour + 4;
    const label =
      startHour === 0
        ? '12a'
        : startHour < 12
          ? `${startHour}a`
          : startHour === 12
            ? '12p'
            : `${startHour - 12}p`;
    const seconds = userSessions
      .filter((s) => {
        const dt = new Date(s.startedAt);
        return getLocalDayKey(dt) === todayKey && dt.getHours() >= startHour && dt.getHours() < endHour;
      })
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    return { date: `${todayKey}-${startHour}`, label, seconds };
  });

  // Monthly breakdown: 5 rolling 6-day windows
  const monthlySeries = Array.from({ length: 6 }, (_, i) => {
    const end = new Date(now);
    end.setDate(now.getDate() - (5 - i) * 5);
    end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    start.setDate(end.getDate() - 4);
    start.setHours(0, 0, 0, 0);
    const seconds = userSessions
      .filter((s) => {
        const dt = new Date(s.startedAt);
        return dt >= start && dt <= end;
      })
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    return {
      date: getLocalDayKey(start),
      label: start.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      seconds,
    };
  });

  const groupMap = new Map<string, { groupId: string | null; groupName: string; seconds: number; sessions: number }>();
  for (const s of userSessions) {
    const key = s.groupId || 'solo';
    const grp = s.groupId ? db.groups.find((g) => g.id === s.groupId) : null;
    const existing = groupMap.get(key) || {
      groupId: s.groupId,
      groupName: grp ? grp.name : 'Solo Focus',
      seconds: 0,
      sessions: 0,
    };
    existing.seconds += s.durationSeconds;
    existing.sessions += 1;
    groupMap.set(key, existing);
  }

  const sessions = userSessions.map((s) => {
    const grp = s.groupId ? db.groups.find((g) => g.id === s.groupId) : null;
    return {
      ...s,
      groupName: grp ? grp.name : 'Solo Focus',
    };
  });

  return {
    stats: {
      dailySeconds,
      weeklySeconds,
      monthlySeconds,
      totalSeconds,
      dailySessions,
      weeklySessions,
      monthlySessions,
      totalSessions: userSessions.length,
      currentStreakDays,
      dailyGoalMinutes: user.dailyGoalMinutes,
    },
    dailySeries,
    weeklySeries,
    monthlySeries,
    groupBreakdown: Array.from(groupMap.values()).sort((a, b) => b.seconds - a.seconds),
    sessions,
  };
}

function getAuthTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = getAuthTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return;
  }
  const user = db.users.find((u) => u.id === userId);
  if (!user || user.isCommunityProfile) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

function csrfGuard(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();

  // If authenticated via explicit Bearer header, CSRF cookie attack does not apply
  if (req.headers.authorization?.startsWith('Bearer ')) return next();

  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'StudySphere') return next();

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return next();
    } catch {
      // fall through to rejection
    }
  }

  res.status(403).json({ error: 'Request origin could not be verified.' });
}

async function startServer() {
  ensureDirectories();

  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1.5mb' }));
  app.use('/api', csrfGuard);

  // Security headers for non-iframe-breaking defense
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Safe uploaded avatar serving route
  app.get('/api/avatars/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const resolved = path.resolve(AVATAR_DIR, filename);
    if (!resolved.startsWith(AVATAR_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Auth: Register
  app.post('/api/auth/register', rateLimitAuth, (req, res) => {
    const name = String(req.body?.name || '').trim();
    const rawUsername = String(req.body?.username || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const category = String(req.body?.category || 'college') as EducationCategory;
    const bio = String(req.body?.bio || '').trim().slice(0, 180);
    const requestedAvatar = String(req.body?.avatarUrl || '').trim();

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!isValidUsername(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using letters, numbers, underscores, or periods.',
      });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please select a valid education category.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (db.users.some((u) => u.username === rawUsername)) {
      res.status(409).json({ error: 'That username is already taken. Try another one.' });
      return;
    }

    const avatarUrl = isSafeAvatarUrl(requestedAvatar)
      ? requestedAvatar
      : Array.from(DEFAULT_AVATARS)[db.users.length % DEFAULT_AVATARS.size];

    const { hash, salt } = hashPassword(password);
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name,
      username: rawUsername,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      avatarUrl,
      category,
      bio,
      showLiveStatus: true,
      dailyGoalMinutes: 120,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);

    // Automatically add new student to a welcoming matching public group
    const matchingGroup =
      db.groups.find((g) => g.visibility === 'public' && g.category === category) ||
      db.groups.find((g) => g.visibility === 'public');
    if (matchingGroup && !matchingGroup.members.some((m) => m.userId === newUser.id)) {
      matchingGroup.members.push({
        userId: newUser.id,
        role: 'member',
        joinedAt: newUser.createdAt,
      });
    }

    saveDatabase();

    const token = signToken(newUser.id);
    setSessionCookie(res, token);
    res.status(201).json({ token, user: toPrivateProfile(newUser) });
  });

  // Auth: Login
  app.post('/api/auth/login', rateLimitAuth, (req, res) => {
    const identifier = String(req.body?.identifier || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your email or username and password.' });
      return;
    }

    const user = db.users.find(
      (u) => !u.isCommunityProfile && (u.email === identifier || u.username === identifier)
    );
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid credentials. Please check your details and try again.' });
      return;
    }

    const token = signToken(user.id);
    setSessionCookie(res, token);
    res.json({ token, user: toPrivateProfile(user) });
  });

  // Auth: Logout
  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Auth: Current user
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toPrivateProfile(req.user!) });
  });

  // Profile: Update details
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 2 || name.length > 60) {
        res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
        return;
      }
      user.name = name;
    }
    if (typeof req.body?.username === 'string') {
      const username = req.body.username.trim().toLowerCase().replace(/^@/, '');
      if (!isValidUsername(username)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, underscores, or periods.',
        });
        return;
      }
      if (db.users.some((u) => u.id !== user.id && u.username === username)) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      user.username = username;
    }
    if (typeof req.body?.category === 'string') {
      const category = req.body.category as EducationCategory;
      if (!VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Invalid education category.' });
        return;
      }
      user.category = category;
    }
    if (typeof req.body?.bio === 'string') {
      user.bio = req.body.bio.trim().slice(0, 180);
    }
    if (typeof req.body?.avatarUrl === 'string') {
      const candidate = req.body.avatarUrl.trim();
      if (candidate === '' || isSafeAvatarUrl(candidate)) {
        user.avatarUrl = candidate;
      } else {
        res.status(400).json({ error: 'Please choose a supported avatar image.' });
        return;
      }
    }
    if (typeof req.body?.showLiveStatus === 'boolean') {
      user.showLiveStatus = req.body.showLiveStatus;
    }
    if (typeof req.body?.dailyGoalMinutes === 'number' && Number.isFinite(req.body.dailyGoalMinutes)) {
      user.dailyGoalMinutes = Math.min(720, Math.max(15, Math.round(req.body.dailyGoalMinutes)));
    }

    saveDatabase();
    broadcastEvent('presence_update', { userId: user.id });
    res.json({ user: toPrivateProfile(user) });
  });

  // Profile: Upload avatar image safely to disk
  app.post('/api/profile/avatar', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const raw = String(req.body?.imageDataUrl || '');
    const match = raw.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Please upload a PNG, JPG, or WebP image.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 750_000) {
      res.status(400).json({ error: 'Image must be smaller than 750 KB.' });
      return;
    }

    // Check magic bytes for PNG / JPEG / WebP
    const isPng = buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isJpg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.length > 12 &&
      buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
      buffer.slice(8, 12).toString('ascii') === 'WEBP';

    if ((ext === 'png' && !isPng) || (ext === 'jpg' && !isJpg) || (ext === 'webp' && !isWebp)) {
      res.status(400).json({ error: 'File contents do not match a valid image format.' });
      return;
    }

    const safeFileName = `${user.id}-${Date.now()}.${ext}`;
    const targetPath = path.resolve(AVATAR_DIR, safeFileName);
    if (!targetPath.startsWith(AVATAR_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    user.avatarUrl = `/api/avatars/${safeFileName}`;
    saveDatabase();
    res.json({ user: toPrivateProfile(user), avatarUrl: user.avatarUrl });
  });

  // Real-time Server-Sent Events stream
  app.get('/api/stream', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const clientId = crypto.randomBytes(8).toString('hex');
    sseClients.set(clientId, { id: clientId, userId: user.id, res });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(clientId);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(clientId);
    });
  });

  // Dashboard snapshot
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const statsBundle = computeUserStats(user);

    const myGroups = db.groups
      .filter((g) => g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.activeCount - a.activeCount || b.totalStudySeconds - a.totalStudySeconds);

    const discoverGroups = db.groups
      .filter((g) => g.visibility === 'public' && !g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.activeCount - a.activeCount || b.totalStudySeconds - a.totalStudySeconds);

    const myGroupIds = new Set(myGroups.map((g) => g.id));
    const livePeers = db.activeSessions
      .filter((a) => a.userId !== user.id && a.groupId !== null && myGroupIds.has(a.groupId))
      .filter((a) => {
        const peer = db.users.find((u) => u.id === a.userId);
        return Boolean(peer && peer.showLiveStatus);
      })
      .map(toLiveMemberSession)
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const active = db.activeSessions.find((a) => a.userId === user.id);

    res.json({
      user: toPrivateProfile(user),
      stats: statsBundle.stats,
      activeSession: active ? toLiveMemberSession(active) : null,
      myGroups,
      discoverGroups,
      livePeers,
      weeklySeries: statsBundle.weeklySeries,
      recentSessions: statsBundle.sessions.slice(0, 6),
    });
  });

  // Groups: List
  app.get('/api/groups', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const myGroups = db.groups
      .filter((g) => g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.totalStudySeconds - a.totalStudySeconds);

    const discoverGroups = db.groups
      .filter((g) => g.visibility === 'public' && !g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.totalStudySeconds - a.totalStudySeconds);

    res.json({ myGroups, discoverGroups });
  });

  // Groups: Create
  app.post('/api/groups', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 240);
    const category = String(req.body?.category || user.category) as EducationCategory;
    const visibility = String(req.body?.visibility || 'public') as GroupVisibility;
    const iconMotif = String(req.body?.iconMotif || 'lotus') as GroupIconMotif;

    if (name.length < 3 || name.length > 60) {
      res.status(400).json({ error: 'Group name must be between 3 and 60 characters.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }
    if (!VALID_VISIBILITIES.has(visibility)) {
      res.status(400).json({ error: 'Visibility must be public or private.' });
      return;
    }
    if (!VALID_MOTIFS.has(iconMotif)) {
      res.status(400).json({ error: 'Please choose a valid group emblem.' });
      return;
    }

    const group: StoredGroup = {
      id: `grp_${crypto.randomBytes(6).toString('hex')}`,
      name,
      description,
      category,
      visibility,
      iconMotif,
      ownerId: user.id,
      inviteCode: generateInviteCode(),
      baseStudySeconds: 0,
      members: [{ userId: user.id, role: 'owner', joinedAt: new Date().toISOString() }],
      createdAt: new Date().toISOString(),
    };

    db.groups.push(group);
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.status(201).json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Join by invite code (must precede :id route)
  app.post('/api/groups/join-by-code', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const rawCode = String(req.body?.inviteCode || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '');
    if (!rawCode) {
      res.status(400).json({ error: 'Please enter a group invite code.' });
      return;
    }
    const normalized = rawCode.includes('-')
      ? rawCode
      : rawCode.length === 8
        ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`
        : rawCode;

    const group = db.groups.find((g) => g.inviteCode.toUpperCase() === normalized);
    if (!group) {
      res.status(404).json({ error: 'No study group found with that invite code.' });
      return;
    }
    if (!group.members.some((m) => m.userId === user.id)) {
      group.members.push({
        userId: user.id,
        role: 'member',
        joinedAt: new Date().toISOString(),
      });
      saveDatabase();
      broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    }
    res.json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Detail (strict privacy enforcement for private groups)
  app.get('/api/groups/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    const isMember = group.members.some((m) => m.userId === user.id);
    if (group.visibility === 'private' && !isMember) {
      res.status(403).json({
        error: 'This is a private study group. Ask a member for an invite code to join.',
      });
      return;
    }
    res.json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Update (owner only)
  app.patch('/api/groups/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    if (group.ownerId !== user.id) {
      res.status(403).json({ error: 'Only the group creator can edit group settings.' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 3 || name.length > 60) {
        res.status(400).json({ error: 'Group name must be between 3 and 60 characters.' });
        return;
      }
      group.name = name;
    }
    if (typeof req.body?.description === 'string') {
      group.description = req.body.description.trim().slice(0, 240);
    }
    if (typeof req.body?.category === 'string' && VALID_CATEGORIES.has(req.body.category as EducationCategory)) {
      group.category = req.body.category as EducationCategory;
    }
    if (typeof req.body?.visibility === 'string' && VALID_VISIBILITIES.has(req.body.visibility as GroupVisibility)) {
      group.visibility = req.body.visibility as GroupVisibility;
    }
    if (typeof req.body?.iconMotif === 'string' && VALID_MOTIFS.has(req.body.iconMotif as GroupIconMotif)) {
      group.iconMotif = req.body.iconMotif as GroupIconMotif;
    }
    if (req.body?.regenerateInviteCode === true) {
      group.inviteCode = generateInviteCode();
    }

    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Join
  app.post('/api/groups/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    if (group.members.some((m) => m.userId === user.id)) {
      res.json({ group: toGroupDetail(group, user.id) });
      return;
    }
    if (group.visibility === 'private') {
      const provided = String(req.body?.inviteCode || '').trim().toUpperCase();
      if (!provided || provided !== group.inviteCode.toUpperCase()) {
        res.status(403).json({ error: 'A valid invite code is required to join this private group.' });
        return;
      }
    }
    group.members.push({
      userId: user.id,
      role: 'member',
      joinedAt: new Date().toISOString(),
    });
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Invite / add member by username
  app.post('/api/groups/:id/members', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    const requesterMembership = group.members.find((m) => m.userId === user.id);
    if (!requesterMembership) {
      res.status(403).json({ error: 'Only group members can invite others.' });
      return;
    }
    const targetUsername = String(req.body?.username || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const target = db.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: `No student found with username @${targetUsername}.` });
      return;
    }
    if (group.members.some((m) => m.userId === target.id)) {
      res.status(409).json({ error: `${target.name} is already in this group.` });
      return;
    }
    group.members.push({
      userId: target.id,
      role: 'member',
      joinedAt: new Date().toISOString(),
    });
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.status(201).json({ group: toGroupDetail(group, user.id) });
  });

  // Groups: Leave or remove member
  app.delete('/api/groups/:id/members/:memberId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    const targetId = req.params.memberId;
    const isSelf = targetId === user.id;
    const isOwner = group.ownerId === user.id;

    if (!isSelf && !isOwner) {
      res.status(403).json({ error: 'Only the group creator can remove other members.' });
      return;
    }
    if (targetId === group.ownerId && group.members.length > 1) {
      // Transfer ownership cleanly to the next earliest member
      const nextOwner = group.members.find((m) => m.userId !== group.ownerId);
      if (nextOwner) {
        nextOwner.role = 'owner';
        group.ownerId = nextOwner.userId;
      }
    }
    group.members = group.members.filter((m) => m.userId !== targetId);
    if (group.members.length === 0) {
      db.groups = db.groups.filter((g) => g.id !== group.id);
    }
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id });
    res.json({ ok: true, left: isSelf });
  });

  // Students: Minimal public search for inviting
  app.get('/api/students/search', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase().replace(/^@/, '');
    if (q.length < 1) {
      const suggestions = db.users
        .filter((u) => u.id !== req.user!.id)
        .slice(0, 8)
        .map(toPublicProfile);
      res.json({ students: suggestions });
      return;
    }
    const matches = db.users
      .filter(
        (u) =>
          u.id !== req.user!.id &&
          (u.username.includes(q) || u.name.toLowerCase().includes(q))
      )
      .slice(0, 10)
      .map(toPublicProfile);
    res.json({ students: matches });
  });

  // Sessions: Start live timer
  app.post('/api/sessions/start', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const rawGroupId = req.body?.groupId ? String(req.body.groupId) : null;
    const subject = String(req.body?.subject || '').trim().slice(0, 80) || 'Focused study';

    let targetGroup: StoredGroup | null = null;
    if (rawGroupId) {
      targetGroup = db.groups.find((g) => g.id === rawGroupId) || null;
      if (!targetGroup || !targetGroup.members.some((m) => m.userId === user.id)) {
        res.status(403).json({ error: 'You must join that group before starting a group session.' });
        return;
      }
    }

    // Stop any previous active session seamlessly so there is only 1 active timer per student
    const existingIdx = db.activeSessions.findIndex((a) => a.userId === user.id);
    if (existingIdx !== -1) {
      const [prev] = db.activeSessions.splice(existingIdx, 1);
      const durationSeconds = Math.max(
        1,
        Math.floor((Date.now() - new Date(prev.startedAt).getTime()) / 1000)
      );
      if (durationSeconds >= 10) {
        db.completedSessions.push({
          id: `ses_${crypto.randomBytes(6).toString('hex')}`,
          userId: user.id,
          groupId: prev.groupId,
          subject: prev.subject,
          startedAt: prev.startedAt,
          endedAt: new Date().toISOString(),
          durationSeconds,
        });
      }
    }

    const active: StoredActiveSession = {
      id: `act_${crypto.randomBytes(6).toString('hex')}`,
      userId: user.id,
      groupId: targetGroup ? targetGroup.id : null,
      subject,
      startedAt: new Date().toISOString(),
    };
    db.activeSessions.push(active);
    saveDatabase();

    const liveSession = toLiveMemberSession(active)!;
    broadcastEvent(
      'presence_update',
      { type: 'started', groupId: active.groupId, userId: user.id },
      getGroupAudience(targetGroup)
    );
    res.status(201).json({ activeSession: liveSession });
  });

  // Sessions: Stop live timer & record completed session
  app.post('/api/sessions/stop', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idx = db.activeSessions.findIndex((a) => a.userId === user.id);
    if (idx === -1) {
      res.status(404).json({ error: 'You do not have an active study session right now.' });
      return;
    }

    const [active] = db.activeSessions.splice(idx, 1);
    const endedAt = new Date().toISOString();
    const durationSeconds = Math.max(
      1,
      Math.floor((new Date(endedAt).getTime() - new Date(active.startedAt).getTime()) / 1000)
    );

    const group = active.groupId
      ? db.groups.find((g) => g.id === active.groupId) || null
      : null;

    const record: StoredCompletedSession = {
      id: `ses_${crypto.randomBytes(6).toString('hex')}`,
      userId: user.id,
      groupId: active.groupId,
      subject: active.subject,
      startedAt: active.startedAt,
      endedAt,
      durationSeconds,
    };

    db.completedSessions.push(record);
    saveDatabase();

    const groupTotalSeconds = group ? getGroupTotalSeconds(group) : null;
    broadcastEvent(
      'presence_update',
      { type: 'stopped', groupId: active.groupId, userId: user.id },
      getGroupAudience(group)
    );

    res.json({
      session: {
        ...record,
        groupName: group ? group.name : 'Solo Focus',
      },
      groupTotalSeconds,
    });
  });

  // Sessions: Complete personal history & stats
  app.get('/api/sessions', requireAuth, (req: AuthedRequest, res) => {
    const bundle = computeUserStats(req.user!);
    res.json(bundle);
  });

  // Catch-all for unknown /api routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: hmrEnabled ? undefined : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudySphere server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudySphere server:', err);
  process.exit(1);
});
