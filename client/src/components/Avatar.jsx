import React from 'react';

export function Avatar({ name = '?', color = '#4F46E5', size = 'sm' }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase())
    .slice(0, 2)
    .join('');

  const sizeClasses = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-sm',
  }[size];

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white ${sizeClasses}`}
      style={{ backgroundColor: color }}
      title={name}
    >
      {initials || '?'}
    </span>
  );
}
