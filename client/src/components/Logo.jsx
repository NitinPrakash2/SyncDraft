import React from 'react';

export function Logo({ size = 'md', showText = true, className = '' }) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconSize} shrink-0 drop-shadow-sm transition-transform duration-200 group-hover:scale-105`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="syncdraft-logo-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#syncdraft-logo-grad)" />
        <path
          d="M21 15h15.5L45 23.5V46a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3V18a3 3 0 0 1 3-3Z"
          fill="#FFFFFF"
        />
        <path d="M36.5 15V21a2.5 2.5 0 0 0 2.5 2.5H45L36.5 15Z" fill="#C7D2FE" />
        <rect x="23" y="29" width="16" height="3" rx="1.5" fill="#4F46E5" />
        <rect x="23" y="35" width="12" height="3" rx="1.5" fill="#818CF8" />
        <rect x="23" y="41" width="9" height="3" rx="1.5" fill="#A5B4FC" />
        <circle cx="43.5" cy="42.5" r="5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
      {showText && (
        <span className={`${textSize} font-bold tracking-tight text-slate-900`}>
          Sync<span className="text-indigo-600">Draft</span>
        </span>
      )}
    </span>
  );
}
