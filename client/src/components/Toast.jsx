import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const VARIANTS = {
  success: {
    title: 'Success',
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    border: 'border-emerald-200/80',
    bar: 'bg-emerald-500',
  },
  error: {
    title: 'Something went wrong',
    icon: AlertCircle,
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
    border: 'border-rose-200/80',
    bar: 'bg-rose-500',
  },
  info: {
    title: 'Notice',
    icon: Info,
    iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    border: 'border-indigo-200/80',
    bar: 'bg-indigo-500',
  },
};

function ToastItem({ toast, onDismiss }) {
  const duration = toast.duration || 3600;
  const variant = VARIANTS[toast.type] || VARIANTS.info;
  const Icon = variant.icon;

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`toast-enter pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border bg-white shadow-xl shadow-slate-900/10 ${variant.border}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${variant.iconBg}`}
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-900">
            {toast.title || variant.title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Auto-dismiss progress bar */}
      <div className="h-[3px] w-full bg-slate-100">
        <div
          className={`toast-progress h-full ${variant.bar}`}
          style={{ animationDuration: `${duration}ms` }}
        />
      </div>
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts?.length) return null;

  return (
    <div className="no-print pointer-events-none fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-2.5">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
