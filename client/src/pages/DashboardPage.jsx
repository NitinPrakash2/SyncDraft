import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Upload,
  Search,
  Trash2,
  Users,
  Share2,
  Paperclip,
  Clock,
  FolderOpen,
  Layers,
} from 'lucide-react';
import { api } from '../api';
import { useDocuments } from '../context/DocumentContext';
import { AppHeader } from '../components/AppHeader';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/RoleBadge';
import { ShareModal } from '../components/ShareModal';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function DashboardPage({ onNotify }) {
  const {
    documents,
    loading,
    filter,
    setFilter,
    search,
    setSearch,
    fetchDocuments,
    upsertDocument,
    removeDocument,
  } = useDocuments();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDocuments(filter, search).catch((err) => {
        onNotify?.({ type: 'error', message: err.message });
      });
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [fetchDocuments, filter, search, onNotify]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const { document: created } = await api.createDocument({
        title: 'Untitled Document',
        content: '<p></p>',
      });
      upsertDocument(created);
      navigate(`/docs/${created.id}`);
    } catch (err) {
      onNotify?.({ type: 'error', message: err.message });
    } finally {
      setCreating(false);
    }
  };

  const handleImportChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const { document: imported } = await api.importDocument(file);
      upsertDocument(imported);
      onNotify?.({
        type: 'success',
        message: `Imported "${file.name}" as a new editable document.`,
      });
      navigate(`/docs/${imported.id}`);
    } catch (err) {
      onNotify?.({ type: 'error', message: err.message });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteDocument(deleteTarget.id);
      removeDocument(deleteTarget.id);
      onNotify?.({ type: 'success', message: `Deleted "${deleteTarget.title}".` });
    } catch (err) {
      onNotify?.({ type: 'error', message: err.message });
    } finally {
      setDeleteTarget(null);
    }
  };

  const tabs = [
    { key: 'all', label: 'All documents' },
    { key: 'owned', label: 'Owned by me' },
    { key: 'shared', label: 'Shared with me' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Hero actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Your workspace
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Your private and shared documents in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".txt,.md,.docx"
              onChange={handleImportChange}
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
              title="Supported formats: .txt, .md, .docx (max 5 MB)"
            >
              <Upload className="h-4 w-4 text-slate-500" />
              {importing ? 'Importing...' : 'Import file'}
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={handleCreate}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creating ? 'Creating...' : 'New document'}
            </button>
          </div>
        </div>

        <p className="mt-2 text-right text-[11px] text-slate-400">
          Import supports <code>.txt</code>, <code>.md</code>, and <code>.docx</code> files up
          to 5 MB.
        </p>

        {/* Filter tabs & search */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  filter === tab.key
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents by title..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* Document list */}
        <div className="mt-6">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <FolderOpen className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                {search
                  ? 'No matching documents found'
                  : filter === 'shared'
                  ? 'No documents shared with you yet'
                  : 'Create your first document'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {search
                  ? 'Try a different search keyword.'
                  : filter === 'shared'
                  ? 'When a teammate shares a document with your email, it will appear here.'
                  : 'Start with a blank page or import a .txt, .md, or .docx file.'}
              </p>
              {!search && filter !== 'shared' && (
                <button
                  type="button"
                  onClick={handleCreate}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New document
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => navigate(`/docs/${doc.id}`)}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <RoleBadge role={doc.accessRole} />
                      <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareTarget(doc);
                          }}
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
                          title="Share document"
                          aria-label={`Share ${doc.title}`}
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        {doc.isOwner && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(doc);
                            }}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Delete document"
                            aria-label={`Delete ${doc.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                      {doc.title}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{doc.isOwner ? 'Owned by you' : `Owner: ${doc.owner.name}`}</span>
                      {doc.sourceFileName && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          Imported
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2.5 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(doc.updatedAt)}
                      </span>
                      <span>{doc.wordCount} words</span>
                      {doc.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-0.5">
                          <Paperclip className="h-3 w-3" />
                          {doc.attachments.length}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center -space-x-1.5">
                      {doc.collaborators.length > 0 ? (
                        doc.collaborators.slice(0, 3).map(({ user: c }) => (
                          <Avatar
                            key={c.id}
                            name={c.name}
                            color={c.avatarColor}
                            size="xs"
                          />
                        ))
                      ) : (
                        <Users className="h-3.5 w-3.5 text-slate-300" />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <ShareModal
        isOpen={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        document={shareTarget}
        onDocumentUpdated={(updated) => {
          setShareTarget(updated);
          upsertDocument(updated);
        }}
        onNotify={onNotify}
      />

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">Delete document?</h3>
            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-800">{deleteTarget.title}</strong> and any
              attached files? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
