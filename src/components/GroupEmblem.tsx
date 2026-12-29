import { useId } from 'react';
import type { GroupIconMotif } from '../types';
import { getGroupLevelInfo } from '../lib/studyLevels';

interface GroupEmblemProps {
  motif: GroupIconMotif;
  totalStudySeconds: number;
  size?: number;
  forceLevel?: number;
  className?: string;
}

function renderMotifGlyph(motif: GroupIconMotif, level: number, stroke: string, fill: string) {
  switch (motif) {
    case 'lotus':
      return (
        <g>
          <path
            d="M50 28 C58 40 58 56 50 68 C42 56 42 40 50 28 Z"
            fill={fill}
            fillOpacity={level >= 2 ? 0.92 : 0.78}
          />
          <path
            d="M50 67 C34 62 28 49 32 37 C41 42 47 53 50 67 Z"
            fill={stroke}
            fillOpacity={level >= 3 ? 0.76 : 0.55}
          />
          <path
            d="M50 67 C66 62 72 49 68 37 C59 42 53 53 50 67 Z"
            fill={stroke}
            fillOpacity={level >= 3 ? 0.76 : 0.55}
          />
          {level >= 3 && (
            <>
              <path
                d="M50 68 C29 68 20 56 22 46 C33 49 42 56 50 68 Z"
                fill={fill}
                fillOpacity="0.4"
              />
              <path
                d="M50 68 C71 68 80 56 78 46 C67 49 58 56 50 68 Z"
                fill={fill}
                fillOpacity="0.4"
              />
            </>
          )}
          <circle cx="50" cy="49" r={level >= 4 ? 4.2 : 3} fill="#FFFFFF" />
        </g>
      );

    case 'compass':
      return (
        <g>
          <circle
            cx="50"
            cy="50"
            r="20"
            fill="none"
            stroke={stroke}
            strokeWidth={level >= 3 ? 2.5 : 2}
            strokeOpacity="0.65"
          />
          <path d="M50 26 L58 50 L50 46 L42 50 Z" fill={fill} />
          <path d="M50 74 L58 50 L50 54 L42 50 Z" fill={stroke} fillOpacity="0.55" />
          <circle cx="50" cy="50" r="3.5" fill="#FFFFFF" />
          {level >= 4 && (
            <>
              <line x1="50" y1="20" x2="50" y2="25" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="50" y1="75" x2="50" y2="80" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="20" y1="50" x2="25" y2="50" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="75" y1="50" x2="80" y2="50" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
        </g>
      );

    case 'atom':
      return (
        <g>
          <ellipse
            cx="50"
            cy="50"
            rx="24"
            ry="10"
            fill="none"
            stroke={stroke}
            strokeWidth="2.2"
            transform="rotate(0 50 50)"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="24"
            ry="10"
            fill="none"
            stroke={fill}
            strokeWidth="2.2"
            transform="rotate(60 50 50)"
          />
          {level >= 2 && (
            <ellipse
              cx="50"
              cy="50"
              rx="24"
              ry="10"
              fill="none"
              stroke={stroke}
              strokeWidth="2.2"
              strokeOpacity="0.8"
              transform="rotate(-60 50 50)"
            />
          )}
          <circle cx="50" cy="50" r={level >= 4 ? 6.5 : 5} fill={fill} />
          <circle cx="50" cy="50" r="2.2" fill="#FFFFFF" />
          {level >= 3 && <circle cx="74" cy="50" r="3" fill={stroke} />}
          {level >= 4 && <circle cx="38" cy="29" r="3" fill={fill} />}
        </g>
      );

    case 'lantern':
      return (
        <g>
          <line x1="41" y1="30" x2="59" y2="30" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <path d="M50 24 L50 30" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <rect
            x="36"
            y="33"
            width="28"
            height="34"
            rx="12"
            fill={fill}
            fillOpacity={level >= 2 ? 0.9 : 0.72}
          />
          <path
            d="M50 40 C55 47 55 55 50 61 C45 55 45 47 50 40 Z"
            fill="#FFFFFF"
            fillOpacity={level >= 3 ? 0.95 : 0.85}
          />
          <line x1="41" y1="70" x2="59" y2="70" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'tree':
      return (
        <g>
          <path d="M50 74 L50 46" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 60 L40 50" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M50 56 L60 47" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="50" cy="36" r={level >= 3 ? 13 : 11} fill={fill} fillOpacity="0.88" />
          <circle cx="37" cy="46" r={level >= 2 ? 9.5 : 7.5} fill={stroke} fillOpacity="0.7" />
          <circle cx="63" cy="46" r={level >= 2 ? 9.5 : 7.5} fill={stroke} fillOpacity="0.7" />
          {level >= 4 && <circle cx="50" cy="33" r="4" fill="#FFFFFF" fillOpacity="0.85" />}
          <line x1="38" y1="75" x2="62" y2="75" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.5" />
        </g>
      );

    case 'crystal':
      return (
        <g>
          <polygon points="50,24 70,45 50,76 30,45" fill={fill} fillOpacity="0.84" />
          <polygon points="50,24 70,45 50,50" fill="#FFFFFF" fillOpacity="0.34" />
          <polygon points="50,50 70,45 50,76" fill={stroke} fillOpacity="0.45" />
          <polyline
            points="30,45 50,50 70,45"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeOpacity="0.8"
          />
          <line x1="50" y1="24" x2="50" y2="76" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.55" />
        </g>
      );

    case 'orbit':
      return (
        <g>
          <circle cx="50" cy="50" r="22" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray={level >= 3 ? '0' : '5 4'} strokeOpacity="0.75" />
          <circle cx="50" cy="50" r="11" fill={fill} />
          <circle cx="50" cy="50" r="4" fill="#FFFFFF" fillOpacity="0.88" />
          <circle cx="72" cy="50" r="4.2" fill={stroke} />
          {level >= 2 && <circle cx="33" cy="36" r="3" fill={fill} />}
          {level >= 4 && <circle cx="39" cy="70" r="3.4" fill={stroke} />}
        </g>
      );

    case 'owl':
      return (
        <g>
          <path d="M35 34 L39 42 L61 42 L65 34 L67 54 C67 66 59 73 50 73 C41 73 33 66 33 54 Z" fill={fill} fillOpacity="0.88" />
          <circle cx="43" cy="50" r="6" fill="#FFFFFF" />
          <circle cx="57" cy="50" r="6" fill="#FFFFFF" />
          <circle cx="43" cy="50" r="2.7" fill={stroke} />
          <circle cx="57" cy="50" r="2.7" fill={stroke} />
          <polygon points="47,56 53,56 50,62" fill="#FFFFFF" fillOpacity="0.92" />
        </g>
      );
  }
}

export function GroupEmblem({
  motif,
  totalStudySeconds,
  size = 56,
  forceLevel,
  className = '',
}: GroupEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const info = getGroupLevelInfo(totalStudySeconds);
  const level = forceLevel ? Math.max(1, Math.min(5, forceLevel)) : info.level;

  const palettes: Record<number, { from: string; to: string; bgFrom: string; bgTo: string; stroke: string }> = {
    1: { from: '#60A5FA', to: '#3B82F6', bgFrom: '#EFF6FF', bgTo: '#F5F7FF', stroke: '#3B82F6' },
    2: { from: '#3B82F6', to: '#6366F1', bgFrom: '#EBF2FF', bgTo: '#F0EEFF', stroke: '#4F46E5' },
    3: { from: '#4F46E5', to: '#7C3AED', bgFrom: '#E8EEFF', bgTo: '#F3EDFF', stroke: '#5B21B6' },
    4: { from: '#2563EB', to: '#8B5CF6', bgFrom: '#E0EAFF', bgTo: '#EFE8FF', stroke: '#4338CA' },
    5: { from: '#1D4ED8', to: '#9333EA', bgFrom: '#DBE7FF', bgTo: '#EDE4FF', stroke: '#6D28D9' },
  };

  const palette = palettes[level];
  const gradId = `emblem-grad-${uid}`;
  const bgGradId = `emblem-bg-${uid}`;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-label={`Level ${level} group emblem`}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.from} />
            <stop offset="100%" stopColor={palette.to} />
          </linearGradient>
          <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.bgFrom} />
            <stop offset="100%" stopColor={palette.bgTo} />
          </linearGradient>
        </defs>

        {/* Level 5 outer celestial shimmer ring */}
        {level >= 5 && (
          <g className="emblem-orbit-reverse">
            <circle
              cx="50"
              cy="50"
              r="47"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="1.4"
              strokeDasharray="3 6"
              strokeOpacity="0.65"
            />
            {[0, 60, 120, 180, 240, 300].map((angle) => {
              const rad = (angle * Math.PI) / 180;
              return (
                <circle
                  key={angle}
                  cx={50 + Math.cos(rad) * 47}
                  cy={50 + Math.sin(rad) * 47}
                  r="2.4"
                  fill={`url(#${gradId})`}
                />
              );
            })}
          </g>
        )}

        {/* Level 4 geometric crown arc */}
        {level >= 4 && (
          <g opacity="0.82">
            {[0, 90, 180, 270].map((angle) => {
              const rad = (angle * Math.PI) / 180;
              const x1 = 50 + Math.cos(rad) * 41;
              const y1 = 50 + Math.sin(rad) * 41;
              const x2 = 50 + Math.cos(rad) * 46;
              const y2 = 50 + Math.sin(rad) * 46;
              return (
                <line
                  key={angle}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        )}

        {/* Base serene rounded disc */}
        <circle cx="50" cy="50" r="38" fill={`url(#${bgGradId})`} />

        {/* Level 2+ inner halo border */}
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={level >= 3 ? 2.4 : 1.5}
          strokeOpacity={level >= 2 ? 0.85 : 0.35}
        />

        {/* Level 3+ orbiting constellation dots */}
        {level >= 3 && (
          <g className="emblem-orbit">
            <circle cx="50" cy="12" r="2.8" fill={palette.from} />
            <circle cx="88" cy="50" r="2.2" fill={palette.to} />
            <circle cx="12" cy="50" r="2.2" fill={palette.from} fillOpacity="0.8" />
          </g>
        )}

        {/* Unique motif emblem core */}
        {renderMotifGlyph(motif, level, palette.stroke, `url(#${gradId})`)}
      </svg>
    </div>
  );
}
