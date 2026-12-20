import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  ArrowRight,
  Bold,
  Italic,
  Underline,
  List,
  Check,
  Upload,
  Paperclip,
  Share2,
  ShieldCheck,
  Download,
  Sparkles,
  Lock,
  Users,
  CheckCircle2,
  Layers,
  Database,
} from 'lucide-react';
import { api } from '../api';
import { AppHeader } from '../components/AppHeader';
import { Logo } from '../components/Logo';
import { Avatar } from '../components/Avatar';

const FEATURES = [
  {
    icon: FileText,
    title: 'Rich-Text Editing',
    description:
      'Powered by TipTap (ProseMirror) with headings, bold, italic, underline, lists, blockquotes, code blocks, and undo/redo.',
  },
  {
    icon: Upload,
    title: 'Import Existing Drafts',
    description:
      'Upload .txt, .md, or .docx files (up to 5 MB) and convert them straight into clean, editable documents.',
  },
  {
    icon: Share2,
    title: 'Role-Based Sharing',
    description:
      'Keep clear ownership with Owner, Editor, and Viewer permissions enforced both in the UI and on every API route.',
  },
  {
    icon: Paperclip,
    title: 'Document Attachments',
    description:
      'Attach PDFs, images, and reference files right alongside your draft with authenticated downloads.',
  },
  {
    icon: Download,
    title: 'Autosave & Export',
    description:
      'Debounced autosave keeps work safe with live status indicators, plus one-click Markdown (.md) and print-to-PDF export.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe & Always Saved',
    description:
      'Every change saves securely in the cloud with private account access and protected sharing.',
  },
];

const STEPS = [
  {
    number: '01',
    icon: Upload,
    title: 'Create or import',
    description:
      'Start from a blank Word-sized page or upload a .txt, .md, or .docx file to turn existing notes into a structured draft.',
  },
  {
    number: '02',
    icon: Layers,
    title: 'Format & attach context',
    description:
      'Use clean headings, checklists, quotes, resizable images, and clipboard screenshots while keeping reference files attached.',
  },
  {
    number: '03',
    icon: Share2,
    title: 'Share with confidence',
    description:
      'Invite teammates as Editors or Viewers, update roles anytime, or revoke access with a single click.',
  },
];

const ROLES = [
  {
    name: 'Owner',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Full control over document lifecycle and access.',
    permissions: [
      'Read, edit, and rename document',
      'Share & manage collaborator roles',
      'Upload or delete attachments',
      'Permanently delete document',
    ],
  },
  {
    name: 'Editor',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Collaborate actively on content and supporting files.',
    permissions: [
      'Read, edit, and rename document',
      'Export to Markdown or PDF',
      'Upload or delete attachments',
      'Cannot delete doc or change roles',
    ],
  },
  {
    name: 'Viewer',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Safe read-only access for stakeholders and reviewers.',
    permissions: [
      'Read formatted document content',
      'Download attached files',
      'Export to Markdown or PDF',
      'Editing locked at API & UI level',
    ],
  },
];

export function LandingPage() {
  const [stats, setStats] = useState(null);
  const [demoUsers, setDemoUsers] = useState([]);

  useEffect(() => {
    api
      .getStats()
      .then((res) => setStats(res))
      .catch(() => setStats(null));

    api
      .getDemoUsers()
      .then((res) => setDemoUsers(res.users || []))
      .catch(() => setDemoUsers([]));
  }, []);

  const statItems = stats
    ? [
        { label: 'Active Accounts', value: stats.users, icon: Users },
        { label: 'Documents Created', value: stats.documents, icon: FileText },
        { label: 'Shared Links', value: stats.collaborations, icon: Share2 },
        { label: 'Attached Files', value: stats.attachments, icon: Paperclip },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <AppHeader showNav />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/40 via-white to-white pb-20 pt-16 sm:pt-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="animate-fade-up inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3.5 py-1 text-xs font-medium text-indigo-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Lightweight collaborative documents for modern teams
              </div>

              <h1 className="animate-fade-up-delay-1 mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.1]">
                Write together.{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  Ship specs faster.
                </span>
              </h1>

              <p className="animate-fade-up-delay-2 mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                SyncDraft gives product, engineering, and design teams a calm,
                Word-sized editor with rich-text formatting, clipboard screenshots,
                instant file imports, and clear role-based sharing.
              </p>

              <div className="animate-fade-up-delay-3 mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  to="/auth?mode=register"
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-6 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 hover:shadow-md active:translate-y-0 sm:w-auto"
                >
                  Start writing free
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  to="/auth"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
                >
                  Try demo workspace
                </Link>
              </div>

              {demoUsers.length > 0 && (
                <div className="animate-fade-up-delay-3 mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                  <div className="flex -space-x-1.5">
                    {demoUsers.map((u) => (
                      <Avatar
                        key={u.id}
                        name={u.name}
                        color={u.avatarColor}
                        size="xs"
                      />
                    ))}
                  </div>
                  <span>
                    {demoUsers.length} demo{' '}
                    {demoUsers.length === 1 ? 'account' : 'accounts'} ready to explore
                  </span>
                </div>
              )}
            </div>

            {/* Live API Workspace Stats Strip */}
            {statItems.length > 0 && (
              <div className="animate-fade-up-delay-3 mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
                {statItems.map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                  >
                    <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <p className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                      {value}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Interactive Editor Preview Mockup */}
            <div className="animate-fade-up-delay-3 mx-auto mt-12 max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800">
                    SyncDraft Editor Preview
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    <Check className="h-2.5 w-2.5" /> Saved
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {demoUsers.length > 0 && (
                    <div className="flex -space-x-1.5">
                      {demoUsers.slice(0, 3).map((u) => (
                        <Avatar
                          key={u.id}
                          name={u.name}
                          color={u.avatarColor}
                          size="xs"
                        />
                      ))}
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                    <Share2 className="h-3 w-3" /> Share
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 border-b border-slate-100 bg-white px-4 py-2 text-slate-500">
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  Heading 1
                </span>
                <span className="h-4 w-px bg-slate-200" />
                <Bold className="h-3.5 w-3.5" />
                <Italic className="h-3.5 w-3.5" />
                <Underline className="h-3.5 w-3.5" />
                <span className="h-4 w-px bg-slate-200" />
                <List className="h-3.5 w-3.5" />
                <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Check className="h-3 w-3 text-emerald-500" /> Auto-saved
                </span>
              </div>

              <div className="mx-auto max-w-2xl space-y-4 px-6 py-8 text-left sm:px-10">
                <h2 className="text-2xl font-bold text-slate-900">
                  Aligned product specs, zero clutter
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Write on clean US Letter sheets that expand automatically as you
                  type, paste screenshots straight from your clipboard, and control
                  access per teammate.
                </p>
                <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>Import drafts from .txt, .md, and .docx files</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>Resizable inline images with snap alignment guides</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>Right-click menu &amp; easy sharing permissions</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="border-t border-slate-100 bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Features
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Everything your team needs to draft and share
              </h2>
              <p className="mt-3 text-sm text-slate-500 sm:text-base">
                Intentionally focused on the workflows that matter most — no bloat,
                no steep learning curve.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-200/60"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="border-t border-slate-100 bg-slate-50/70 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Workflow
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                From blank page to shared doc in seconds
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map(({ number, icon: Icon, title, description }) => (
                <div
                  key={number}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-widest text-indigo-600">
                      STEP {number}
                    </span>
                    <Icon className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600" />
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-slate-900">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role Permissions */}
        <section id="roles" className="border-t border-slate-100 bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Access Control
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Clear permissions for every collaborator
              </h2>
              <p className="mt-3 text-sm text-slate-500 sm:text-base">
                Owned and shared documents are visually separated and enforced
                server-side on every request.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {ROLES.map((role) => (
                <div
                  key={role.name}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${role.badgeClass}`}
                    >
                      {role.name}
                    </span>
                    {role.name === 'Viewer' ? (
                      <Lock className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Users className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{role.description}</p>
                  <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                    {role.permissions.map((perm) => (
                      <li key={perm} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Light, airy Bottom CTA */}
        <section className="px-4 pb-20 pt-4 sm:px-6">
          <div className="mx-auto max-w-5xl rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-violet-50 px-6 py-14 text-center shadow-sm sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Ready to streamline your team&apos;s drafts?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:text-base">
              Open your workspace to create, import, format, and share documents in seconds.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/auth?mode=register"
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-6 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 sm:w-auto"
              >
                Create free account
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/auth"
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-slate-50 sm:w-auto"
              >
                Open demo login
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="w-full px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-1.5">
              <Link to="/" className="group inline-flex items-center">
                <Logo size="sm" />
              </Link>
              <p className="text-xs text-slate-500">
                Simple, focused documents for modern teams.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
              <a href="#features" className="transition hover:text-indigo-600">
                Features
              </a>
              <a href="#workflow" className="transition hover:text-indigo-600">
                How it works
              </a>
              <a href="#roles" className="transition hover:text-indigo-600">
                Permissions
              </a>
              <Link to="/auth" className="transition hover:text-indigo-600">
                Sign in
              </Link>
            </nav>
          </div>

          <div className="mt-6 border-t border-slate-200/80 pt-5 text-xs text-slate-400">
            © {new Date().getFullYear()} SyncDraft. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
