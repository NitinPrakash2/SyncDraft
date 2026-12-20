import React, { useRef, useState } from 'react';
import {
  Paperclip,
  UploadCloud,
  Download,
  Trash2,
  X,
  FileText,
  FileImage,
  FileCode2,
  File,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import { api } from '../api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatShortDate(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getFileMeta(filename = '') {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') {
    return {
      ext: 'PDF',
      icon: FileText,
      bg: 'bg-rose-50 text-rose-600 border-rose-200/80',
      pill: 'bg-rose-50 text-rose-700',
    };
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    return {
      ext: ext.toUpperCase(),
      icon: FileImage,
      bg: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      pill: 'bg-emerald-50 text-emerald-700',
    };
  }
  if (ext === 'md') {
    return {
      ext: 'MD',
      icon: FileCode2,
      bg: 'bg-violet-50 text-violet-600 border-violet-200/80',
      pill: 'bg-violet-50 text-violet-700',
    };
  }
  if (ext === 'docx' || ext === 'txt') {
    return {
      ext: ext.toUpperCase(),
      icon: FileText,
      bg: 'bg-indigo-50 text-indigo-600 border-indigo-200/80',
      pill: 'bg-indigo-50 text-indigo-700',
    };
  }
  return {
    ext: ext.toUpperCase() || 'FILE',
    icon: File,
    bg: 'bg-slate-100 text-slate-600 border-slate-200',
    pill: 'bg-slate-100 text-slate-600',
  };
}

const FORMAT_CHIPS = ['PDF', 'PNG', 'JPG', 'GIF', 'TXT', 'MD', 'DOCX'];

export function AttachmentsDrawer({
  isOpen,
  onClose,
  document: doc,
  readOnly,
  onDocumentUpdated,
  onNotify,
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  if (!isOpen || !doc) return null;

  const totalSize = doc.attachments.reduce((sum, att) => sum + (att.size || 0), 0);

  const uploadSingleFile = async (file) => {
    if (!file || readOnly) return;
    setUploading(true);
    try {
      const { document: updated } = await api.uploadAttachment(doc.id, file);
      onDocumentUpdated(updated);
      onNotify?.({
        type: 'success',
        title: 'File attached',
        message: `"${file.name}" was added to this document.`,
      });
    } catch (err) {
      onNotify?.({
        type: 'error',
        title: 'Upload failed',
        message: err.message,
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    uploadSingleFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!readOnly && !uploading) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (readOnly || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) uploadSingleFile(file);
  };

  const handleDownload = async (att) => {
    try {
      await api.downloadAttachment(doc.id, att.id, att.originalName);
      onNotify?.({
        type: 'info',
        title: 'Download started',
        message: `Downloading "${att.originalName}".`,
      });
    } catch (err) {
      onNotify?.({ type: 'error', message: err.message });
    }
  };

  const handleDelete = async (att) => {
    setDeletingId(att.id);
    try {
      const { document: updated } = await api.deleteAttachment(doc.id, att.id);
      onDocumentUpdated(updated);
      onNotify?.({
        type: 'success',
        title: 'Attachment removed',
        message: `Removed "${att.originalName}".`,
      });
    } catch (err) {
      onNotify?.({ type: 'error', message: err.message });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <aside className="no-print flex w-[340px] shrink-0 flex-col border-l border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
            <Paperclip className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Attachments</h3>
              <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {doc.attachments.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Reference files for this doc</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close attachments panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {!readOnly && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.md,.docx"
              onChange={handleFileChange}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-all ${
                isDragging
                  ? 'scale-[1.01] border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/40'
              } disabled:cursor-not-allowed disabled:opacity-70`}
            >
              <span
                className={`mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm transition ${
                  isDragging
                    ? 'border-indigo-200 bg-indigo-100 text-indigo-600'
                    : 'border-slate-200 bg-white text-slate-500 group-hover:border-indigo-200 group-hover:text-indigo-600'
                }`}
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                ) : (
                  <UploadCloud className="h-5 w-5" />
                )}
              </span>

              <p className="text-xs font-semibold text-slate-800">
                {uploading
                  ? 'Uploading attachment...'
                  : isDragging
                  ? 'Drop file to attach'
                  : 'Click to upload or drag & drop'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Maximum file size: <span className="font-medium text-slate-500">5 MB</span>
              </p>

              <div className="mt-3 flex flex-wrap justify-center gap-1">
                {FORMAT_CHIPS.map((fmt) => (
                  <span
                    key={fmt}
                    className="rounded-md border border-slate-200/80 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </button>
          </div>
        )}

        {/* Attached Files List */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Attached files
            </h4>
            {doc.attachments.length > 0 && (
              <span className="text-[11px] font-medium text-slate-400">
                {formatBytes(totalSize)} total
              </span>
            )}
          </div>

          {doc.attachments.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-9 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-300 shadow-sm ring-1 ring-slate-200/60">
                <FolderOpen className="h-5 w-5" />
              </span>
              <p className="text-xs font-semibold text-slate-700">No files attached yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                {readOnly
                  ? 'Attachments added by the owner or editors will appear here.'
                  : 'Add briefs, PDFs, screenshots, or reference notes to keep them with this doc.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {doc.attachments.map((att) => {
                const meta = getFileMeta(att.originalName);
                const Icon = meta.icon;
                const isDeleting = deletingId === att.id;

                return (
                  <li
                    key={att.id}
                    className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-indigo-200 hover:shadow-sm"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.bg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-semibold text-slate-800"
                        title={att.originalName}
                      >
                        {att.originalName}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${meta.pill}`}
                        >
                          {meta.ext}
                        </span>
                        <span>{formatBytes(att.size)}</span>
                        {att.uploadedAt && (
                          <>
                            <span>·</span>
                            <span>{formatShortDate(att.uploadedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownload(att)}
                        className="rounded-lg border border-transparent p-1.5 text-slate-400 transition hover:border-indigo-100 hover:bg-indigo-50 hover:text-indigo-600"
                        title={`Download ${att.originalName}`}
                        aria-label={`Download ${att.originalName}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(att)}
                          className="rounded-lg border border-transparent p-1.5 text-slate-400 transition hover:border-rose-100 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          title={`Remove ${att.originalName}`}
                          aria-label={`Remove ${att.originalName}`}
                        >
                          {isDeleting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
