interface StudyDeskIconProps {
  isStudying: boolean;
  color?: string;
  size?: number;
}

/**
 * YPT-inspired iconic study desk flame/lamp tile icon.
 * Lights up brightly with a warm flame glow when the student is actively studying,
 * and rests quietly in muted outline when idle.
 */
export function StudyDeskIcon({ isStudying, color, size = 56 }: StudyDeskIconProps) {
  const activeFill = color || 'var(--ypt-accent)';

  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl transition-all ${
        isStudying ? 'timer-breathe' : 'opacity-65'
      }`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {isStudying && (
        <span
          className="absolute inset-0 rounded-2xl blur-md opacity-30"
          style={{ backgroundColor: activeFill }}
        />
      )}
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className="relative z-10"
      >
        {/* Background halo circle */}
        <circle
          cx="32"
          cy="32"
          r="28"
          fill={isStudying ? activeFill : 'currentColor'}
          fillOpacity={isStudying ? 0.14 : 0.08}
        />

        {/* Flame / lamp glow above the focused student */}
        {isStudying ? (
          <path
            d="M32 10C35.2 14.8 40 17.6 40 23.2C40 27.6 36.4 31 32 31C27.6 31 24 27.6 24 23.2C24 19.6 26.2 16.9 28.1 15C28.2 17.1 29.4 18.2 30.6 18.4C29.8 15.6 30.6 12.6 32 10Z"
            fill={activeFill}
          />
        ) : (
          <path
            d="M32 13C34.5 16.6 38 18.7 38 22.8C38 26.1 35.3 28.8 32 28.8C28.7 28.8 26 26.1 26 22.8C26 20 27.7 18 29.1 16.5C29.2 18 30 18.9 31 19C30.4 16.9 30.9 14.9 32 13Z"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {/* Inner spark */}
        {isStudying && (
          <path
            d="M32 20.5C33.4 22.5 34.8 23.8 34.8 25.6C34.8 27.2 33.6 28.4 32 28.4C30.4 28.4 29.2 27.2 29.2 25.6C29.2 23.8 30.6 22.5 32 20.5Z"
            fill="#FFF7ED"
          />
        )}

        {/* Focused student desk & open book */}
        <path
          d="M16 42H48"
          stroke={isStudying ? activeFill : 'currentColor'}
          strokeOpacity={isStudying ? 1 : 0.45}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M21 42V50M43 42V50"
          stroke={isStudying ? activeFill : 'currentColor'}
          strokeOpacity={isStudying ? 0.85 : 0.35}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Open book on desk */}
        <path
          d="M21 38.5C24.5 36.8 28.5 37 32 39.2C35.5 37 39.5 36.8 43 38.5V41.5H21V38.5Z"
          fill={isStudying ? activeFill : 'currentColor'}
          fillOpacity={isStudying ? 0.85 : 0.25}
        />
      </svg>
    </div>
  );
}
