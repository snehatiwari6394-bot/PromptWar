import React from 'react';

interface VerihireLogoProps {
  variant?: 'dark-text' | 'light-text';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function VerihireLogo({
  variant = 'dark-text',
  size = 'md',
  showTagline = false,
}: VerihireLogoProps) {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const wordmarkSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const textColor = variant === 'light-text' ? 'text-white' : 'text-slate-900';
  const accentColor = variant === 'light-text' ? 'text-emerald-400' : 'text-emerald-600';
  const taglineColor = variant === 'light-text' ? 'text-slate-400' : 'text-slate-500';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="verihire-bg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#0F766E" />
          </linearGradient>
          <linearGradient id="verihire-accent" x1="12" y1="12" x2="30" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#D1FAE5" />
          </linearGradient>
        </defs>
        {/* Faceted Verification Hexagon Seal */}
        <path
          d="M20 2.5L35 10.5V22.5C35 30.2 28.4 35.7 20 38C11.6 35.7 5 30.2 5 22.5V10.5L20 2.5Z"
          fill="url(#verihire-bg)"
        />
        <path
          d="M20 5.2L32.4 11.8V22.3C32.4 28.6 27 33.1 20 35.2C13 33.1 7.6 28.6 7.6 22.3V11.8L20 5.2Z"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
        {/* Geometric Interlocking V + Checkmark */}
        <path
          d="M12.5 15.2L18.7 25.8L28.5 13.6"
          stroke="url(#verihire-accent)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="28.5" cy="13.6" r="2" fill="#A7F3D0" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-display ${wordmarkSize} font-black tracking-[0.16em] uppercase ${textColor}`}
        >
          VERI<span className={accentColor}>HIRE</span>
        </span>
        {showTagline && (
          <span className={`text-[11px] font-medium mt-0.5 tracking-normal ${taglineColor}`}>
            Verify trust and get hired
          </span>
        )}
      </span>
    </span>
  );
}
