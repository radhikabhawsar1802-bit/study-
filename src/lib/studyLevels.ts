import type { EducationCategory, GroupIconMotif } from '../types';

export interface EducationCategoryOption {
  id: EducationCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export const EDUCATION_CATEGORIES: EducationCategoryOption[] = [
  {
    id: 'school',
    label: 'School (CBSE / ICSE / State)',
    shortLabel: 'School',
    description: 'Classes 6–12, boards, and daily homework',
  },
  {
    id: 'college',
    label: 'College & University',
    shortLabel: 'College',
    description: 'UG, PG, semesters, and research',
  },
  {
    id: 'competitive_exams',
    label: 'NEET / JEE / UPSC / SSC',
    shortLabel: 'Exams',
    description: 'Competitive & entrance exam preparation',
  },
  {
    id: 'skills',
    label: 'Coding & Skills',
    shortLabel: 'Skills',
    description: 'Programming, design, languages, self-study',
  },
];

export const CATEGORY_LABELS: Record<EducationCategory, string> = {
  school: 'School Classes',
  college: 'College & University',
  competitive_exams: 'Competitive Exams',
  skills: 'Coding & Skills',
};

export const CATEGORY_SHORT_LABELS: Record<EducationCategory, string> = {
  school: 'School',
  college: 'College',
  competitive_exams: 'Exams',
  skills: 'Skills',
};

export const SUBJECT_COLORS = [
  { hex: '#2563EB', label: 'Cobalt Blue' },
  { hex: '#4F46E5', label: 'Indigo' },
  { hex: '#7C3AED', label: 'Iris Purple' },
  { hex: '#0284C7', label: 'Sky Blue' },
  { hex: '#0D9488', label: 'Calm Teal' },
  { hex: '#6366F1', label: 'Periwinkle' },
  { hex: '#9333EA', label: 'Violet' },
  { hex: '#E11D48', label: 'Soft Rose' },
];

export const GROUP_ICON_MOTIFS: Array<{
  id: GroupIconMotif;
  label: string;
}> = [
  { id: 'lotus', label: 'Lotus' },
  { id: 'compass', label: 'Compass' },
  { id: 'atom', label: 'Atom' },
  { id: 'lantern', label: 'Lantern' },
  { id: 'tree', label: 'Growth Tree' },
  { id: 'crystal', label: 'Prism' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'owl', label: 'Scholar Owl' },
];

export const AVATAR_PRESETS: Array<{
  id: string;
  label: string;
  url: string;
  color: string;
  bg: string;
}> = [
  { id: 'flame', label: 'Focus Flame', url: 'icon:flame', color: '#F05A28', bg: '#FFF1EB' },
  { id: 'lamp', label: 'Study Lamp', url: 'icon:lamp', color: '#D97706', bg: '#FEF3C7' },
  { id: 'book', label: 'Open Book', url: 'icon:book', color: '#2563EB', bg: '#DBEAFE' },
  { id: 'sprout', label: 'Growth Leaf', url: 'icon:sprout', color: '#059669', bg: '#D1FAE5' },
  { id: 'target', label: 'Goal Target', url: 'icon:target', color: '#DC2626', bg: '#FEE2E2' },
  { id: 'moon', label: 'Night Owl', url: 'icon:moon', color: '#4F46E5', bg: '#E0E7FF' },
  { id: 'graduation', label: 'Scholar Cap', url: 'icon:graduation', color: '#7C3AED', bg: '#EDE9FE' },
  { id: 'coffee', label: 'Study Chai', url: 'icon:coffee', color: '#0D9488', bg: '#CCFBF1' },
];

export const HERO_STUDY_IMAGE = '/src/assets/images/hero_auth_study_1798548192187.jpg';

export interface GroupLevelDefinition {
  level: number;
  title: string;
  minHours: number;
  maxHours: number | null;
  tagline: string;
  accentFrom: string;
  accentTo: string;
}

export const GROUP_LEVELS: GroupLevelDefinition[] = [
  {
    level: 1,
    title: 'Spark',
    minHours: 0,
    maxHours: 5,
    tagline: 'Minimal emblem lit by your first study sessions',
    accentFrom: '#60A5FA',
    accentTo: '#3B82F6',
  },
  {
    level: 2,
    title: 'Glow',
    minHours: 5,
    maxHours: 25,
    tagline: 'Inner halo ring unlocks with steady momentum',
    accentFrom: '#3B82F6',
    accentTo: '#6366F1',
  },
  {
    level: 3,
    title: 'Bloom',
    minHours: 25,
    maxHours: 75,
    tagline: 'Orbiting focus nodes emerge around the emblem',
    accentFrom: '#4F46E5',
    accentTo: '#7C3AED',
  },
  {
    level: 4,
    title: 'Radiant',
    minHours: 75,
    maxHours: 150,
    tagline: 'Layered crown geometry and violet aura shine',
    accentFrom: '#2563EB',
    accentTo: '#8B5CF6',
  },
  {
    level: 5,
    title: 'Luminary',
    minHours: 150,
    maxHours: null,
    tagline: 'Full multi-ring celestial crest for dedicated scholars',
    accentFrom: '#1D4ED8',
    accentTo: '#9333EA',
  },
];

export function getGroupLevelInfo(totalStudySeconds: number) {
  const totalHours = Math.max(0, totalStudySeconds / 3600);
  let current = GROUP_LEVELS[0];
  for (const levelDef of GROUP_LEVELS) {
    if (totalHours >= levelDef.minHours) {
      current = levelDef;
    }
  }
  const next = GROUP_LEVELS.find((l) => l.level === current.level + 1) ?? null;
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      tagline: current.tagline,
      accentFrom: current.accentFrom,
      accentTo: current.accentTo,
      totalHours,
      nextLevel: null,
      hoursToNext: 0,
      progressPercent: 100,
    };
  }
  const span = next.minHours - current.minHours;
  const elapsed = totalHours - current.minHours;
  const progressPercent = Math.min(100, Math.max(0, (elapsed / span) * 100));
  return {
    level: current.level,
    title: current.title,
    tagline: current.tagline,
    accentFrom: current.accentFrom,
    accentTo: current.accentTo,
    totalHours,
    nextLevel: next,
    hoursToNext: Math.max(0, next.minHours - totalHours),
    progressPercent,
  };
}

export function getDDayLabel(examDate: string): string | null {
  if (!examDate) return null;
  const target = new Date(`${examDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (24 * 3600 * 1000));
  if (diffDays > 0) return `D-${diffDays}`;
  if (diffDays === 0) return 'D-Day';
  return `D+${Math.abs(diffDays)}`;
}

export function formatDurationShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${s}s`;
}

export function formatHoursDecimal(totalSeconds: number): string {
  const hours = Math.max(0, totalSeconds) / 3600;
  if (hours >= 100) return `${hours.toFixed(0)}h`;
  if (hours >= 10) return `${hours.toFixed(1)}h`;
  if (hours >= 1) return `${hours.toFixed(1)}h`;
  const mins = Math.round(totalSeconds / 60);
  return `${mins}m`;
}

export function formatTimerClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatTimeOfDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}
