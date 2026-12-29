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

interface StoredSubject {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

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
  examTitle?: string;
  examDate?: string;
  defaultGroupId?: string | null;
  subjects?: StoredSubject[];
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
  subjectId?: string | null;
  subject: string;
  subjectColor?: string;
  startedAt: string;
}

interface StoredCompletedSession {
  id: string;
  userId: string;
  groupId: string | null;
  subjectId?: string | null;
  subject: string;
  subjectColor?: string;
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
const VALID_SUBJECT_COLORS = new Set([
  '#2563EB',
  '#4F46E5',
  '#7C3AED',
  '#0284C7',
  '#0D9488',
  '#6366F1',
  '#9333EA',
  '#E11D48',
]);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'studysphere.json');
const AVATAR_DIR = path.join(DATA_DIR, 'avatars');
const SESSION_COOKIE_NAME = 'studysphere_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_AVATARS = new Set([
  'icon:flame',
  'icon:lamp',
  'icon:book',
  'icon:sprout',
  'icon:target',
  'icon:moon',
  'icon:graduation',
  'icon:coffee',
]);

const SEED_GROUP_IDS = new Set([
  'grp_med_circle',
  'grp_math_atelier',
  'grp_cs_studio',
  'grp_school_lantern',
]);

function getStarterSubjects(category: EducationCategory): StoredSubject[] {
  const now = new Date().toISOString();
  const defs: Record<EducationCategory, Array<{ name: string; color: string }>> = {
    competitive_exams: [
      { name: 'Physics', color: '#2563EB' },
      { name: 'Chemistry', color: '#7C3AED' },
      { name: 'Biology / Maths', color: '#0D9488' },
      { name: 'Mock Test & Revision', color: '#4F46E5' },
    ],
    school: [
      { name: 'Mathematics', color: '#2563EB' },
      { name: 'Science', color: '#0D9488' },
      { name: 'English', color: '#7C3AED' },
      { name: 'Social Studies', color: '#6366F1' },
    ],
    college: [
      { name: 'Core Lectures', color: '#2563EB' },
      { name: 'Assignments', color: '#4F46E5' },
      { name: 'Exam Prep', color: '#7C3AED' },
      { name: 'Reading & Notes', color: '#0284C7' },
    ],
    skills: [
      { name: 'Coding & Practice', color: '#2563EB' },
      { name: 'Projects', color: '#7C3AED' },
      { name: 'Theory & Concepts', color: '#0D9488' },
      { name: 'Review', color: '#6366F1' },
    ],
  };
  return (defs[category] || defs.college).map((item, idx) => ({
    id: `sub_${crypto.randomBytes(5).toString('hex')}_${idx}`,
    name: item.name,
    color: item.color,
    createdAt: now,
  }));
}

function ensureUserDefaults(user: StoredUser): boolean {
  let changed = false;
  if (!Array.isArray(user.subjects) || user.subjects.length === 0) {
    user.subjects = getStarterSubjects(user.category);
    changed = true;
  }
  if (typeof user.examTitle !== 'string') {
    user.examTitle = '';
    changed = true;
  }
  if (typeof user.examDate !== 'string') {
    user.examDate = '';
    changed = true;
  }
  if (user.defaultGroupId === undefined) {
    user.defaultGroupId = null;
    changed = true;
  }
  return changed;
}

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
  for (const pair of cookieHeader.split(';')) {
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

// 100% clean real-only database: zero demo students, zero fake sessions, zero fake study hours
function createEmptyDatabase(): DatabaseSchema {
  return {
    version: 2,
    users: [],
    groups: [],
    activeSessions: [],
    completedSessions: [],
  };
}

let db: DatabaseSchema = loadDatabase();

function loadDatabase(): DatabaseSchema {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createEmptyDatabase();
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

    let dirty = false;

    // Strip any previously seeded demo community profiles & fake sessions
    const seedUserIds = new Set(
      parsed.users.filter((u) => u.isCommunityProfile).map((u) => u.id)
    );
    if (seedUserIds.size > 0) {
      parsed.users = parsed.users.filter((u) => !u.isCommunityProfile);
      dirty = true;
    }

    const beforeActive = parsed.activeSessions.length;
    parsed.activeSessions = parsed.activeSessions.filter(
      (a) => !a.id.startsWith('act_seed_') && !seedUserIds.has(a.userId)
    );
    if (parsed.activeSessions.length !== beforeActive) dirty = true;

    const beforeCompleted = parsed.completedSessions.length;
    parsed.completedSessions = parsed.completedSessions.filter(
      (s) => !s.id.startsWith('ses_seed_') && !seedUserIds.has(s.userId)
    );
    if (parsed.completedSessions.length !== beforeCompleted) dirty = true;

    // Clean seed members & fake baseStudySeconds from groups, keeping any real members intact
    const cleanedGroups: StoredGroup[] = [];
    for (const grp of parsed.groups) {
      const realMembers = grp.members.filter((m) => !seedUserIds.has(m.userId));
      if (realMembers.length !== grp.members.length) {
        grp.members = realMembers;
        dirty = true;
      }
      if (SEED_GROUP_IDS.has(grp.id) && grp.baseStudySeconds > 0) {
        grp.baseStudySeconds = 0;
        dirty = true;
      }
      if (realMembers.length === 0 && SEED_GROUP_IDS.has(grp.id)) {
        dirty = true;
        continue;
      }
      if (realMembers.length > 0 && seedUserIds.has(grp.ownerId)) {
        grp.ownerId = realMembers[0].userId;
        realMembers[0].role = 'owner';
        dirty = true;
      }
      cleanedGroups.push(grp);
    }
    parsed.groups = cleanedGroups;

    const defaultIcons = Array.from(DEFAULT_AVATARS);
    for (let i = 0; i < parsed.users.length; i++) {
      const user = parsed.users[i];
      if (ensureUserDefaults(user)) dirty = true;
      if (!user.avatarUrl || user.avatarUrl.includes('/src/assets/images/avatar_student_')) {
        user.avatarUrl = defaultIcons[i % defaultIcons.length];
        dirty = true;
      }
    }

    if (parsed.version !== 2) {
      parsed.version = 2;
      dirty = true;
    }

    if (dirty) {
      saveDatabase(parsed);
    }
    return parsed;
  } catch {
    const initial = createEmptyDatabase();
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
  if (group.visibility === 'public') return undefined;
  return new Set(group.members.map((m) => m.userId));
}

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
  ensureUserDefaults(user);
  return {
    ...toPublicProfile(user),
    email: user.email,
    showLiveStatus: user.showLiveStatus,
    dailyGoalMinutes: user.dailyGoalMinutes,
    examTitle: user.examTitle || '',
    examDate: user.examDate || '',
    defaultGroupId: user.defaultGroupId || null,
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

function isValidColor(color: string): boolean {
  return VALID_SUBJECT_COLORS.has(color.toUpperCase());
}

function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getGroupTotalSeconds(group: StoredGroup): number {
  const recorded = db.completedSessions
    .filter((s) => s.groupId === group.id)
    .reduce((sum, s) => sum + s.durationSeconds, 0);
  return Math.max(0, group.baseStudySeconds || 0) + recorded;
}

function getGroupTodaySeconds(group: StoredGroup): number {
  const todayKey = getLocalDayKey(new Date());
  return db.completedSessions
    .filter(
      (s) => s.groupId === group.id && getLocalDayKey(new Date(s.startedAt)) === todayKey
    )
    .reduce((sum, s) => sum + s.durationSeconds, 0);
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
    todayStudySeconds: getGroupTodaySeconds(group),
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
    subjectId: active.subjectId || null,
    subject: active.subject,
    subjectColor: active.subjectColor || '#4F46E5',
    startedAt: active.startedAt,
  };
}

function toGroupDetail(group: StoredGroup, viewerId: string) {
  const summary = toGroupSummary(group, viewerId);
  const todayKey = getLocalDayKey(new Date());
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
      const todayStudySeconds = memberSessions
        .filter((s) => getLocalDayKey(new Date(s.startedAt)) === todayKey)
        .reduce((sum, s) => sum + s.durationSeconds, 0);
      const weeklyStudySeconds = memberSessions
        .filter((s) => new Date(s.startedAt).getTime() >= weekCutoff)
        .reduce((sum, s) => sum + s.durationSeconds, 0);

      const active = db.activeSessions.find(
        (a) =>
          a.userId === m.userId &&
          (a.groupId === group.id || a.groupId === null) &&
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
        todayStudySeconds,
        totalStudySeconds,
        weeklyStudySeconds,
        sessionCount: memberSessions.length,
        isStudying: Boolean(active),
        activeSession: active
          ? {
              sessionId: active.id,
              startedAt: active.startedAt,
              subject: active.subject,
              subjectColor: active.subjectColor || '#4F46E5',
            }
          : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => {
      if (a.isStudying !== b.isStudying) return a.isStudying ? -1 : 1;
      if (b.todayStudySeconds !== a.todayStudySeconds) {
        return b.todayStudySeconds - a.todayStudySeconds;
      }
      return b.totalStudySeconds - a.totalStudySeconds;
    });

  const liveMembers = db.activeSessions
    .filter((a) => {
      const isMember = group.members.some((m) => m.userId === a.userId);
      if (!isMember) return false;
      if (a.groupId !== group.id && a.groupId !== null) return false;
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
      subjectColor: s.subjectColor || '#4F46E5',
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

function computeUserSubjectsWithStats(user: StoredUser) {
  ensureUserDefaults(user);
  const todayKey = getLocalDayKey(new Date());
  const userSessions = db.completedSessions.filter((s) => s.userId === user.id);

  return (user.subjects || []).map((subject) => {
    const matching = userSessions.filter(
      (s) =>
        (s.subjectId && s.subjectId === subject.id) ||
        (!s.subjectId && s.subject.toLowerCase() === subject.name.toLowerCase())
    );
    const todaySeconds = matching
      .filter((s) => getLocalDayKey(new Date(s.startedAt)) === todayKey)
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    const totalSeconds = matching.reduce((sum, s) => sum + s.durationSeconds, 0);
    return {
      ...subject,
      todaySeconds,
      totalSeconds,
      sessionCount: matching.length,
    };
  });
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

  // YPT-style 24-hour timetable minute blocks for today
  const todayBlocks: Array<{
    sessionId: string;
    subject: string;
    subjectColor: string;
    hour: number;
    startMinute: number;
    endMinute: number;
  }> = [];

  for (const s of userSessions) {
    const start = new Date(s.startedAt);
    const end = new Date(s.endedAt);
    if (getLocalDayKey(start) !== todayKey && getLocalDayKey(end) !== todayKey) {
      continue;
    }
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);
    const clippedStart = start < dayStart ? dayStart : start;
    const clippedEnd = end > dayEnd ? dayEnd : end;
    let startMin = clippedStart.getHours() * 60 + clippedStart.getMinutes();
    const endMin = Math.max(
      startMin + 1,
      clippedEnd.getHours() * 60 + clippedEnd.getMinutes()
    );
    while (startMin < endMin && startMin < 1440) {
      const hour = Math.floor(startMin / 60);
      const hourBoundary = (hour + 1) * 60;
      const segEnd = Math.min(endMin, hourBoundary);
      todayBlocks.push({
        sessionId: s.id,
        subject: s.subject,
        subjectColor: s.subjectColor || '#4F46E5',
        hour,
        startMinute: startMin % 60,
        endMinute: segEnd === hourBoundary ? 60 : segEnd % 60,
      });
      startMin = segEnd;
    }
  }

  // Subject breakdown
  const subjectMap = new Map<
    string,
    { subject: string; subjectColor: string; seconds: number; sessions: number }
  >();
  for (const s of userSessions) {
    const key = s.subject.toLowerCase();
    const existing = subjectMap.get(key) || {
      subject: s.subject,
      subjectColor: s.subjectColor || '#4F46E5',
      seconds: 0,
      sessions: 0,
    };
    existing.seconds += s.durationSeconds;
    existing.sessions += 1;
    subjectMap.set(key, existing);
  }

  // Group breakdown
  const groupMap = new Map<
    string,
    { groupId: string | null; groupName: string; seconds: number; sessions: number }
  >();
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
      subjectColor: s.subjectColor || '#4F46E5',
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
    todayBlocks,
    subjectBreakdown: Array.from(subjectMap.values()).sort((a, b) => b.seconds - a.seconds),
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
  ensureUserDefaults(user);
  req.user = user;
  next();
}

function csrfGuard(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();
  if (req.headers.authorization?.startsWith('Bearer ')) return next();
  if (req.headers['x-requested-with'] === 'StudySphere') return next();
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return next();
    } catch {
      // fall through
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

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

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
      dailyGoalMinutes: 240,
      examTitle: '',
      examDate: '',
      defaultGroupId: null,
      subjects: getStarterSubjects(category),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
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

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toPrivateProfile(req.user!) });
  });

  // Profile update (includes YPT exam D-Day & default group)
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
      user.dailyGoalMinutes = Math.min(960, Math.max(15, Math.round(req.body.dailyGoalMinutes)));
    }
    if (typeof req.body?.examTitle === 'string') {
      user.examTitle = req.body.examTitle.trim().slice(0, 48);
    }
    if (typeof req.body?.examDate === 'string') {
      const d = req.body.examDate.trim();
      if (d === '' || /^\d{4}-\d{2}-\d{2}$/.test(d)) {
        user.examDate = d;
      } else {
        res.status(400).json({ error: 'Exam date must be in YYYY-MM-DD format.' });
        return;
      }
    }
    if (req.body?.defaultGroupId === null) {
      user.defaultGroupId = null;
    } else if (typeof req.body?.defaultGroupId === 'string') {
      const grp = db.groups.find((g) => g.id === req.body.defaultGroupId);
      if (grp && grp.members.some((m) => m.userId === user.id)) {
        user.defaultGroupId = grp.id;
      }
    }

    saveDatabase();
    broadcastEvent('presence_update', { userId: user.id });
    res.json({ user: toPrivateProfile(user) });
  });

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
    const isPng =
      buffer.length > 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isJpg =
      buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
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

  // Subjects CRUD (YPT-style individual subject timers)
  app.post('/api/subjects', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    ensureUserDefaults(user);
    if ((user.subjects?.length || 0) >= 20) {
      res.status(400).json({ error: 'You can add up to 20 subjects.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const color = String(req.body?.color || '#2563EB').trim().toUpperCase();
    if (name.length < 1 || name.length > 40) {
      res.status(400).json({ error: 'Subject name must be between 1 and 40 characters.' });
      return;
    }
    if (!isValidColor(color)) {
      res.status(400).json({ error: 'Please pick a valid subject color.' });
      return;
    }
    const subject: StoredSubject = {
      id: `sub_${crypto.randomBytes(5).toString('hex')}`,
      name,
      color,
      createdAt: new Date().toISOString(),
    };
    user.subjects!.push(subject);
    saveDatabase();
    res.status(201).json({ subject });
  });

  app.patch('/api/subjects/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    ensureUserDefaults(user);
    const subject = user.subjects!.find((s) => s.id === req.params.id);
    if (!subject) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 1 || name.length > 40) {
        res.status(400).json({ error: 'Subject name must be between 1 and 40 characters.' });
        return;
      }
      subject.name = name;
    }
    if (typeof req.body?.color === 'string') {
      const color = req.body.color.trim().toUpperCase();
      if (!isValidColor(color)) {
        res.status(400).json({ error: 'Invalid subject color.' });
        return;
      }
      subject.color = color;
    }
    saveDatabase();
    res.json({ subject });
  });

  app.delete('/api/subjects/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    ensureUserDefaults(user);
    const before = user.subjects!.length;
    user.subjects = user.subjects!.filter((s) => s.id !== req.params.id);
    if (user.subjects.length === before) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    saveDatabase();
    res.json({ ok: true });
  });

  // SSE stream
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
    const subjects = computeUserSubjectsWithStats(user);

    const myGroups = db.groups
      .filter((g) => g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.activeCount - a.activeCount || b.totalStudySeconds - a.totalStudySeconds);

    const discoverGroups = db.groups
      .filter((g) => g.visibility === 'public' && !g.members.some((m) => m.userId === user.id))
      .map((g) => toGroupSummary(g, user.id))
      .sort((a, b) => b.activeCount - a.activeCount || b.totalStudySeconds - a.totalStudySeconds);

    const myGroupMemberIds = new Set<string>();
    for (const grp of db.groups) {
      if (grp.members.some((m) => m.userId === user.id)) {
        for (const m of grp.members) {
          if (m.userId !== user.id) myGroupMemberIds.add(m.userId);
        }
      }
    }

    const livePeers = db.activeSessions
      .filter((a) => myGroupMemberIds.has(a.userId))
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
      subjects,
      activeSession: active ? toLiveMemberSession(active) : null,
      myGroups,
      discoverGroups,
      livePeers,
      weeklySeries: statsBundle.weeklySeries,
      recentSessions: statsBundle.sessions.slice(0, 6),
    });
  });

  // Groups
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
    if (!user.defaultGroupId) {
      user.defaultGroupId = group.id;
    }
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.status(201).json({ group: toGroupDetail(group, user.id) });
  });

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
    if (
      typeof req.body?.category === 'string' &&
      VALID_CATEGORIES.has(req.body.category as EducationCategory)
    ) {
      group.category = req.body.category as EducationCategory;
    }
    if (
      typeof req.body?.visibility === 'string' &&
      VALID_VISIBILITIES.has(req.body.visibility as GroupVisibility)
    ) {
      group.visibility = req.body.visibility as GroupVisibility;
    }
    if (
      typeof req.body?.iconMotif === 'string' &&
      VALID_MOTIFS.has(req.body.iconMotif as GroupIconMotif)
    ) {
      group.iconMotif = req.body.iconMotif as GroupIconMotif;
    }
    if (req.body?.regenerateInviteCode === true) {
      group.inviteCode = generateInviteCode();
    }
    saveDatabase();
    broadcastEvent('group_update', { groupId: group.id }, getGroupAudience(group));
    res.json({ group: toGroupDetail(group, user.id) });
  });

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
        res.status(403).json({
          error: 'A valid invite code is required to join this private group.',
        });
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

  app.post('/api/groups/:id/members', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Study group not found.' });
      return;
    }
    if (!group.members.some((m) => m.userId === user.id)) {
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

  // Start live study session (linked to a subject & optional group)
  app.post('/api/sessions/start', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    ensureUserDefaults(user);

    const rawGroupId = req.body?.groupId ? String(req.body.groupId) : user.defaultGroupId || null;
    const rawSubjectId = req.body?.subjectId ? String(req.body.subjectId) : null;

    const matchedSubject = rawSubjectId
      ? user.subjects?.find((s) => s.id === rawSubjectId) || null
      : null;

    const subject =
      matchedSubject?.name ||
      String(req.body?.subject || '').trim().slice(0, 80) ||
      'Focused study';

    const requestedColor = String(req.body?.subjectColor || '').trim().toUpperCase();
    const subjectColor =
      matchedSubject?.color ||
      (isValidColor(requestedColor) ? requestedColor : '#4F46E5');

    let targetGroup: StoredGroup | null = null;
    if (rawGroupId) {
      const candidate = db.groups.find((g) => g.id === rawGroupId) || null;
      if (candidate && candidate.members.some((m) => m.userId === user.id)) {
        targetGroup = candidate;
      } else if (req.body?.groupId) {
        res.status(403).json({ error: 'You must join that group before starting a group session.' });
        return;
      }
    }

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
          subjectId: prev.subjectId || null,
          subject: prev.subject,
          subjectColor: prev.subjectColor || '#4F46E5',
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
      subjectId: matchedSubject?.id || rawSubjectId,
      subject,
      subjectColor,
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
      subjectId: active.subjectId || null,
      subject: active.subject,
      subjectColor: active.subjectColor || '#4F46E5',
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

  app.get('/api/sessions', requireAuth, (req: AuthedRequest, res) => {
    res.json(computeUserStats(req.user!));
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    // Vite 8 still injects /@vite/client in middlewareMode even with hmr:false/ws:false
    // and attempts a WebSocket connection to port 24678, which fails in proxied previews.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(
        [
          'export class ErrorOverlay extends HTMLElement {}',
          'export function createHotContext() {',
          '  return { data: {}, accept() {}, acceptExports() {}, dispose() {}, prune() {}, invalidate() {}, on() {}, off() {}, send() {} };',
          '}',
          'export function updateStyle(id, content) {',
          '  let el = document.querySelector(`style[data-vite-dev-id="${id}"]`);',
          '  if (!el) {',
          '    el = document.createElement("style");',
          '    el.setAttribute("data-vite-dev-id", id);',
          '    document.head.appendChild(el);',
          '  }',
          '  el.textContent = content;',
          '}',
          'export function removeStyle(id) {',
          '  const el = document.querySelector(`style[data-vite-dev-id="${id}"]`);',
          '  if (el) el.remove();',
          '}',
          'export function injectQuery(url, queryToInject) {',
          '  if (!url || (url[0] !== "." && url[0] !== "/")) return url;',
          '  const pathname = url.replace(/[?#].*$/, "");',
          '  const { search, hash } = new URL(url, "http://vite.dev");',
          '  return `${pathname}?${queryToInject}${search ? "&" + search.slice(1) : ""}${hash || ""}`;',
          '}',
        ].join('\n')
      );
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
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
