import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Users } from 'lucide-react';
import { api } from '../lib/api';
import { Avatar } from './Avatar';
import {
  AVATAR_PRESETS,
  EDUCATION_CATEGORIES,
  HERO_STUDY_IMAGE,
} from '../lib/studyLevels';
import type { EducationCategory, StudentPrivateProfile } from '../types';

interface AuthScreenProps {
  onAuthenticated: (user: StudentPrivateProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [category, setCategory] = useState<EducationCategory>('college');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_PRESETS[0].url);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ identifier, password });
        onAuthenticated(res.user);
      } else {
        const res = await api.register({
          name,
          username,
          email,
          password,
          category,
          avatarUrl,
        });
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col lg:flex-row">
      {/* Left serene editorial panel on desktop */}
      <div className="relative hidden lg:flex lg:w-[48%] xl:w-[50%] flex-col justify-between overflow-hidden bg-[#18223C] p-12 text-white">
        <img
          src={HERO_STUDY_IMAGE}
          alt="Peaceful sunlit study desk with notebook and lavender flowers"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101830]/92 via-[#1D2856]/48 to-[#172142]/38" />

        <div className="relative z-10 flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="3.4" fill="#C4B5FD" />
              <circle cx="18.2" cy="7.2" r="1.8" fill="#93C5FD" />
            </svg>
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            StudySphere
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1
            className="font-display text-4xl xl:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            Calm focus, shared with students who care.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#E2E8F8]/90">
            Create public or private study rooms, watch your group emblem evolve with every
            completed hour, and build steady daily momentum together.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#C7D2FE] mb-1">
                <Users className="h-3.5 w-3.5" />
                <span>Live rooms</span>
              </div>
              <p className="font-display text-sm font-medium text-white">See peers studying</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#C7D2FE] mb-1">
                <Lock className="h-3.5 w-3.5" />
                <span>Privacy first</span>
              </div>
              <p className="font-display text-sm font-medium text-white">Member-only groups</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#C7D2FE] mb-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>5 emblem tiers</span>
              </div>
              <p className="font-display text-sm font-medium text-white">Earned by study hrs</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right authentication workspace */}
      <div className="flex-1 flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-[440px]">
          {/* Mobile brand mark */}
          <div className="flex items-center gap-2.5 mb-7 lg:hidden">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="1.8" />
                <circle cx="12" cy="12" r="3.4" fill="#DDD6FE" />
                <circle cx="18.2" cy="7.2" r="1.8" fill="#BAE6FD" />
              </svg>
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-[#141B2D]">
              StudySphere
            </span>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-[#141B2D]">
              {mode === 'register' ? 'Create your student profile' : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-[#56617C]">
              {mode === 'register'
                ? 'Join a peaceful study circle tailored to your classes or exams.'
                : 'Sign in to resume your timer and check in with your groups.'}
            </p>
          </div>

          {/* Segmented control switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#ECEFF7] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-all ${
                mode === 'register'
                  ? 'bg-white text-[#141B2D] shadow-sm'
                  : 'text-[#56617C] hover:text-[#141B2D]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-all ${
                mode === 'login'
                  ? 'bg-white text-[#141B2D] shadow-sm'
                  : 'text-[#56617C] hover:text-[#141B2D]'
              }`}
            >
              Sign in
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-medium text-[#3C465E] mb-1.5"
                    >
                      Full name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aanya Verma"
                      className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-xs font-medium text-[#3C465E] mb-1.5"
                    >
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="aanya.study"
                      className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-[#3C465E] mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-[#3C465E] mb-1.5"
                  >
                    Password (8+ characters)
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] pl-3.5 pr-11 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-[44px] w-[44px] flex items-center justify-center text-[#68738E] hover:text-[#141B2D]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#3C465E] mb-2">
                    Education category
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {EDUCATION_CATEGORIES.map((item) => {
                      const active = category === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setCategory(item.id)}
                          className={`min-h-[44px] rounded-xl border px-3 py-2 text-left transition-all ${
                            active
                              ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E3A8A]'
                              : 'border-[#DCE2F0] bg-white text-[#3C465E] hover:border-[#B6C2E2]'
                          }`}
                        >
                          <div className="text-xs font-semibold leading-tight">{item.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#3C465E] mb-2">
                    Choose your study icon (no photo needed)
                  </span>
                  <div className="grid grid-cols-4 gap-2.5">
                    {AVATAR_PRESETS.map((preset) => {
                      const selected = avatarUrl === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setAvatarUrl(preset.url)}
                          aria-label={`Select ${preset.label} icon`}
                          title={preset.label}
                          className={`h-12 rounded-2xl flex items-center justify-center transition-all border ${
                            selected
                              ? 'ring-2 ring-[#F05A28] ring-offset-1 scale-[1.03] border-transparent'
                              : 'border-[#E6E2DC] opacity-85 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: preset.bg,
                            color: preset.color,
                          }}
                        >
                          <Avatar name={preset.label} src={preset.url} size="sm" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-medium text-[#3C465E] mb-1.5"
                  >
                    Email or username
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@university.edu or username"
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] px-3.5 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#3C465E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE2F0] pl-3.5 pr-11 text-sm text-[#141B2D] placeholder:text-[#94A0BA] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-[44px] w-[44px] flex items-center justify-center text-[#68738E] hover:text-[#141B2D]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] mt-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-sm font-semibold flex items-center justify-center gap-2 study-shadow-lg hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <span>
                {submitting
                  ? mode === 'register'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : mode === 'register'
                    ? 'Create account & enter'
                    : 'Sign in to StudySphere'}
              </span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#68738E] leading-relaxed">
            Your email stays private and is never shared with other students. Passwords are
            securely hashed on the server.
          </p>
        </div>
      </div>
    </div>
  );
}
