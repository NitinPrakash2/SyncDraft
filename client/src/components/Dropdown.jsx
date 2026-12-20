import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Reusable styled dropdown menu replacing native <select> elements.
 * options: [{ value, label, description?, previewClass?, icon? }]
 */
export function Dropdown({
  value,
  options,
  onChange,
  disabled = false,
  align = 'left',
  size = 'md',
  ariaLabel = 'Select option',
  className = '',
  menuWidth = 'w-52',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sizeClasses =
    size === 'sm'
      ? 'h-8 px-2.5 text-xs gap-1.5 min-w-[96px]'
      : size === 'lg'
      ? 'h-[38px] px-3 text-sm gap-2 min-w-[104px]'
      : 'h-8 px-3 text-xs gap-2 min-w-[132px]';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-between rounded-lg border font-medium transition-all ${sizeClasses} ${
          open
            ? 'border-indigo-400 bg-indigo-50/40 text-indigo-700 ring-2 ring-indigo-100'
            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <span className="flex items-center gap-2 truncate">
          {selected?.icon && <selected.icon className="h-3.5 w-3.5 shrink-0 opacity-75" />}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180 text-indigo-500' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`dropdown-enter absolute z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-200/70 ${menuWidth} ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {Icon && (
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] ${
                        isSelected
                          ? 'border-indigo-200 bg-white text-indigo-600'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p
                      className={`truncate ${
                        opt.previewClass || 'text-xs font-medium'
                      }`}
                    >
                      {opt.label}
                    </p>
                    {opt.description && (
                      <p className="truncate text-[11px] text-slate-400">
                        {opt.description}
                      </p>
                    )}
                  </div>
                </div>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
