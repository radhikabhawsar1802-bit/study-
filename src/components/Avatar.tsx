import { useState } from 'react';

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

const GRADIENT_BACKGROUNDS = [
  'from-[#3B82F6] to-[#6366F1]',
  'from-[#6366F1] to-[#8B5CF6]',
  'from-[#2563EB] to-[#7C3AED]',
  'from-[#60A5FA] to-[#6366F1]',
  'from-[#4F46E5] to-[#9333EA]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % GRADIENT_BACKGROUNDS.length;
  }
  return GRADIENT_BACKGROUNDS[Math.abs(hash)];
}

export function Avatar({
  name,
  src,
  size = 'md',
  isStudying = false,
  className = '',
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src && src !== failedSrc);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} relative overflow-hidden rounded-full bg-gradient-to-br ${getGradient(
          name
        )} flex items-center justify-center font-display font-semibold text-white ring-2 ${
          isStudying ? 'ring-[#4F46E5] ring-offset-2 ring-offset-white' : 'ring-white'
        }`}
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
          <span aria-hidden="true">{getInitials(name)}</span>
        )}
      </div>
      {isStudying && (
        <span
          aria-label="Currently studying"
          title="Currently studying"
          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#2563EB] ring-2 ring-white"
        />
      )}
    </div>
  );
}
