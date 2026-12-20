import React from 'react';

const STYLES = {
  owner: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  editor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  viewer: 'bg-amber-50 text-amber-700 border-amber-200',
};

const LABELS = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Viewer',
};

export function RoleBadge({ role }) {
  const style = STYLES[role] || 'bg-slate-100 text-slate-600 border-slate-200';
  const label = LABELS[role] || role;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style}`}
    >
      {label}
    </span>
  );
}
