import { useState } from 'react';
import {
  BookOpen,
  Coffee,
  Flame,
  GraduationCap,
  LampDesk,
  Moon,
  Sprout,
  Target,
} from 'lucide-react';
import { AVATAR_PRESETS } from '../lib/studyLevels';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isStudying?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
};

const ICON_SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-10 w-10',
};

const ICON_MAP: Record<string, typeof Flame> = {
  flame: Flame,
  lamp: LampDesk,
  book: BookOpen,
  sprout: Sprout,
  target: Target,
  moon: Moon,
  graduation: GraduationCap,
  coffee: Coffee,
};

function getPresetByName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_PRESETS.length;
  }
  return AVATAR_PRESETS[Math.abs(hash)];
}

export function renderAvatarIcon(iconKey: string, className: string, strokeWidth = 2.1) {
  const Icon = ICON_MAP[iconKey] || Flame;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

export function Avatar({
  name,
  src,
  size = 'md',
  isStudying = false,
  className = '',
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const isLegacyPortrait = Boolean(
    src && src.includes('/src/assets/images/avatar_student_')
  );
  const isIcon = Boolean(src && src.startsWith('icon:'));
  const showImage = Boolean(src && !isIcon && !isLegacyPortrait && src !== failedSrc);

  const matchedPreset = isIcon
    ? AVATAR_PRESETS.find((p) => p.url === src) || AVATAR_PRESETS[0]
    : getPresetByName(name || 'StudySphere');

  const Icon = ICON_MAP[matchedPreset.id] || Flame;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} relative overflow-hidden rounded-full flex items-center justify-center ring-2 transition-all ${
          isStudying
            ? 'ring-[var(--ypt-accent)] ring-offset-2 ring-offset-[var(--ypt-surface)]'
            : 'ring-white/80'
        }`}
        style={
          showImage
            ? undefined
            : {
                backgroundColor: matchedPreset.bg,
                color: matchedPreset.color,
              }
        }
      >
        {showImage ? (
          <img
            src={src!}
            alt={`${name} profile picture`}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(src || null)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <Icon className={ICON_SIZE_CLASSES[size]} strokeWidth={2.1} aria-hidden="true" />
        )}
      </div>
      {isStudying && (
        <span
          aria-label="Currently studying"
          title="Currently studying"
          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[var(--ypt-accent)] ring-2 ring-white"
        />
      )}
    </div>
  );
}
