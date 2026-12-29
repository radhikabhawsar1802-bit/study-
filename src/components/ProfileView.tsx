import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Calendar, Camera, Check, LogOut, Palette, ShieldCheck } from 'lucide-react';
import { APP_THEMES, type AppTheme } from '../hooks/useTheme';
import { api } from '../lib/api';
import { AVATAR_PRESETS, EDUCATION_CATEGORIES } from '../lib/studyLevels';
import type { EducationCategory, StudentPrivateProfile } from '../types';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  user: StudentPrivateProfile;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onUserUpdated: (user: StudentPrivateProfile) => void;
  onLogout: () => Promise<void>;
}

export function ProfileView({
  user,
  theme,
  onThemeChange,
  onUserUpdated,
  onLogout,
}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [category, setCategory] = useState<EducationCategory>(user.category);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [showLiveStatus, setShowLiveStatus] = useState(user.showLiveStatus);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(user.dailyGoalMinutes);
  const [examTitle, setExamTitle] = useState(user.examTitle || '');
  const [examDate, setExamDate] = useState(user.examDate || '');

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 700_000) {
      setError('Please choose an image smaller than 700 KB.');
      return;
    }
    setError(null);
    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadAvatar(dataUrl);
      setAvatarUrl(res.avatarUrl);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name,
        username,
        category,
        bio,
        avatarUrl,
        showLiveStatus,
        dailyGoalMinutes,
        examTitle: examTitle.trim(),
        examDate,
      });
      onUserUpdated(res.user);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#141B2D]">
            Your profile
          </h1>
          <p className="text-sm text-[#56617C] mt-0.5">
            Manage your study identity, exam D-Day, and privacy controls
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DCE2F0] text-sm font-medium text-[#56617C] hover:text-[#DC2626] hover:border-[#FECACA] flex items-center gap-2"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>

      <PWAInstallButton variant="card" />

      {/* YPT Theme Switcher */}
      <section className="rounded-3xl ypt-surface border ypt-border p-5 study-shadow space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 ypt-accent" />
          <h2 className="font-display text-sm font-semibold ypt-ink">App Theme</h2>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {APP_THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onThemeChange(item.id)}
                className={`rounded-2xl border p-3 text-left transition-all ${
                  active
                    ? 'ypt-accent-soft border-[var(--ypt-accent)]'
                    : 'ypt-surface-soft ypt-border'
                }`}
              >
                <span
                  className="block h-6 w-6 rounded-full border border-black/10 mb-2"
                  style={{ backgroundColor: item.swatch }}
                />
                <p className="text-xs font-semibold ypt-ink truncate">{item.label}</p>
                <p className="text-[10px] ypt-muted truncate">{item.subtitle}</p>
              </button>
            );
          })}
        </div>
      </section>

      <form onSubmit={handleSave} className="rounded-3xl bg-white p-6 sm:p-7 study-shadow space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#EDF1FA]">
          <div className="relative self-start">
            <Avatar name={name || user.name} src={avatarUrl} size="xl" />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile picture"
              className="absolute -bottom-1 -right-1 h-9 w-9 rounded-full bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white flex items-center justify-center shadow-md"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#141B2D]">{user.name}</p>
            <p className="text-xs text-[#56617C]">
              @{user.username}
              <span className="mx-1.5 text-[#C5CEE3]">·</span>
              {user.email}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatarUrl(preset.url)}
                  aria-label={`Choose ${preset.label}`}
                  className={`h-10 w-10 rounded-full overflow-hidden transition-all ${
                    avatarUrl === preset.url
                      ? 'ring-2 ring-[#4F46E5] ring-offset-2 ring-offset-white'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3 rounded-xl bg-[#F0F3FA] text-xs font-medium text-[#141B2D]"
              >
                {uploadingAvatar ? 'Uploading...' : 'Upload photo'}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#991B1B]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#3C465E] mb-1.5">
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
            />
          </div>
          <div>
            <label
              htmlFor="prof-username"
              className="block text-xs font-medium text-[#3C465E] mb-1.5"
            >
              Username
            </label>
            <input
              id="prof-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5]"
            />
          </div>
        </div>

        {/* Target Exam D-Day Countdown */}
        <div className="rounded-2xl bg-[#F7F9FC] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#141B2D]">
            <Calendar className="h-4 w-4 text-[#4F46E5]" />
            <span>Target exam D-Day countdown</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              maxLength={48}
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g., NEET 2027, JEE Main, UPSC"
              className="w-full min-h-[42px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:outline-none focus:border-[#4F46E5]"
            />
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] focus:outline-none focus:border-[#4F46E5]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-[#3C465E] mb-1.5">
            Short study bio
          </label>
          <textarea
            id="prof-bio"
            rows={2}
            maxLength={180}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share what exams or subjects you are preparing for..."
            className="w-full rounded-xl bg-[#F7F9FC] border border-[#DCE2F0] p-3 text-sm text-[#141B2D] focus:bg-white focus:outline-none focus:border-[#4F46E5] resize-none"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#3C465E] mb-2">
            Education category
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EDUCATION_CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`rounded-xl border px-3.5 py-3 text-left transition-all ${
                    active
                      ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E3A8A]'
                      : 'border-[#E3E8F4] bg-white text-[#3C465E]'
                  }`}
                >
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">{item.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-[#EDF1FA] space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="prof-goal" className="text-xs font-medium text-[#3C465E]">
                Daily study target
              </label>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5]">
                {dailyGoalMinutes} min ({(dailyGoalMinutes / 60).toFixed(1)}h)
              </span>
            </div>
            <input
              id="prof-goal"
              type="range"
              min={30}
              max={720}
              step={15}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full accent-[#4F46E5]"
            />
          </div>

          <div className="rounded-2xl bg-[#F7F9FC] p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#4F46E5] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[#141B2D]">
                  Share live session with group members
                </p>
                <p className="text-xs text-[#56617C] mt-0.5">
                  When off, your active desk timer stays visible only to you. Email and full history
                  are always private.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showLiveStatus}
              onClick={() => setShowLiveStatus((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                showLiveStatus ? 'bg-[#4F46E5]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  showLiveStatus ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
              <Check className="h-4 w-4" />
              Profile saved
            </span>
          ) : (
            <span className="text-xs text-[#6E7891]">
              Changes sync across your study desk and groups
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold study-shadow disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
