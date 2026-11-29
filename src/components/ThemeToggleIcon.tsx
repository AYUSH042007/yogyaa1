import React, { useState } from 'react';

interface ThemeToggleIconProps {
  mode: 'sun' | 'moon';
  className?: string;
  sunClassName?: string;
  moonClassName?: string;
}

/**
 * Minimalist SVG Sun <-> Moon icon that transitions smoothly via CSS keyframe
 * rotation and opacity animations without altering theme colors.
 */
export const ThemeToggleIcon: React.FC<ThemeToggleIconProps> = ({
  mode,
  className = 'w-5 h-5',
  sunClassName = '',
  moonClassName = ''
}) => {
  const [prevMode, setPrevMode] = useState<'sun' | 'moon'>(mode);
  const [hasTransitioned, setHasTransitioned] = useState(false);

  if (prevMode !== mode) {
    setPrevMode(mode);
    setHasTransitioned(true);
  }

  const isSun = mode === 'sun';
  const isMoon = mode === 'moon';

  const sunGroupClass = hasTransitioned
    ? isSun
      ? 'theme-icon-sun-enter'
      : 'theme-icon-sun-exit pointer-events-none'
    : isSun
      ? 'opacity-100'
      : 'opacity-0 pointer-events-none';

  const raysGroupClass = hasTransitioned && isSun ? 'theme-icon-rays-enter' : '';

  const moonGroupClass = hasTransitioned
    ? isMoon
      ? 'theme-icon-moon-enter'
      : 'theme-icon-moon-exit pointer-events-none'
    : isMoon
      ? 'opacity-100'
      : 'opacity-0 pointer-events-none';

  const twinkleGroupClass = hasTransitioned && isMoon ? 'theme-icon-twinkle-enter' : '';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} overflow-visible`}
    >
      {/* Minimalist Sun */}
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${sunGroupClass} ${sunClassName}`.trim()}
      >
        <circle cx="12" cy="12" r="4" />
        <g className={raysGroupClass}>
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
          <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="20" y1="12" x2="22" y2="12" />
          <line x1="6.34" y1="17.66" x2="4.93" y2="19.07" />
          <line x1="19.07" y1="4.93" x2="17.66" y2="6.34" />
        </g>
      </g>

      {/* Minimalist Crescent Moon + Twinkle */}
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${moonGroupClass} ${moonClassName}`.trim()}
      >
        <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
        <g className={twinkleGroupClass}>
          <path d="M18 4.2v2.6M16.7 5.5h2.6" strokeWidth="1.75" />
        </g>
      </g>
    </svg>
  );
};
