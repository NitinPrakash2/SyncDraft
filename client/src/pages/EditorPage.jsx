import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import TurndownService from 'turndown';
import { ResizableImage } from '../components/ResizableImage';
import { PaginationExtension } from '../components/PaginationExtension';
import {
  ArrowLeft,
  Share2,
  Save,
  Paperclip,
  Download,
  Printer,
  Check,
  Loader2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { api } from '../api';
import { useDocuments } from '../context/DocumentContext';
import { Logo } from '../components/Logo';
import { EditorToolbar } from '../components/EditorToolbar';
import { ShareModal } from '../components/ShareModal';
import { AttachmentsDrawer } from '../components/AttachmentsDrawer';
import { RoleBadge } from '../components/RoleBadge';
import { Avatar } from '../components/Avatar';
import { EditorContextMenu } from '../components/EditorContextMenu';

const turndown = new TurndownService({ headingStyle: 'atx' });
const MAX_INLINE_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const SUPPORTED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
]);

export function EditorPage({ onNotify }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { upsertDocument } = useDocuments();

  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'unsaved' | 'saving' | 'error'
  const [shareOpen, setShareOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [contextMenu, setContextMenu] = useState(null);

  const pageContentRef = useRef(null);
  const contextImageInputRef = useRef(null);

  const autosaveTimerRef = useRef(null);
  const loadedRef = useRef(false);
  const lastSavedRef = useRef({ title: '', content: '' });
  const titleRef = useRef('');
  const docRef = useRef(null);
  const persistRef = useRef(null);

  titleRef.current = title;
  docRef.current = doc;

  const scheduleAutosave = useCallback(() => {
    if (!loadedRef.current) return;
    setSaveState('unsaved');
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      const currentDoc = docRef.current;
      const currentEditor = editorRef.current;
      if (!currentDoc || currentDoc.accessRole === 'viewer' || !currentEditor) return;
      persistRef.current?.(titleRef.current, currentEditor.getHTML(), { silent: true });
    }, 800);
  }, []);

  const readOnly = doc ? doc.accessRole === 'viewer' : true;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const insertImageFile = useCallback(
    (editorInstance, file) => {
      if (!file || !editorInstance || readOnlyRef.current) return false;
      if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
        onNotify?.({
          type: 'error',
          title: 'Unsupported image format',
          message: 'Please paste or drop a PNG, JPG, GIF, or WEBP image.',
        });
        return true;
      }
      if (file.size > MAX_INLINE_IMAGE_BYTES) {
        onNotify?.({
          type: 'error',
          title: 'Image too large',
          message: 'Inline images must be 3 MB or smaller.',
        });
        return true;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const src = reader.result;
        if (typeof src === 'string') {
          const { state } = editorInstance;
          const { selection } = state;
          const isNodeSelected = Boolean(selection.node);
          const insertPos = isNodeSelected ? selection.to : selection.from;

          editorInstance
            .chain()
            .focus()
            .insertContentAt(insertPos, [
              { type: 'image', attrs: { src, alt: file.name || 'Pasted image' } },
              { type: 'paragraph' },
            ])
            .run();

          scheduleAutosave();
          onNotify?.({
            type: 'success',
            title: 'Image inserted',
            message: 'Added image to your document. Saving automatically...',
          });
        }
      };
      reader.readAsDataURL(file);
      return true;
    },
    [onNotify, scheduleAutosave]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      ResizableImage.configure({
        inline: false,
        allowBase64: true,
      }),
      PaginationExtension.configure({
        onPageCountChange: (count) => {
          setPageCount((prev) => (prev === count ? prev : count));
        },
      }),
      Placeholder.configure({
        placeholder: 'Start writing your document...',
      }),
    ],
    content: '<p></p>',
    editable: false,
    editorProps: {
      handlePaste: (_view, event) => {
        if (readOnlyRef.current) return false;
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.type.startsWith('image/'));
        if (!imageItem) return false;
        const file = imageItem.getAsFile();
        if (!file) return false;
        event.preventDefault();
        return insertImageFile(editorRef.current, file);
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (moved || readOnlyRef.current) return false;
        const files = Array.from(event.dataTransfer?.files || []);
        const imageFile = files.find((f) => f.type.startsWith('image/'));
        if (!imageFile) return false;
        event.preventDefault();
        return insertImageFile(editorRef.current, imageFile);
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (!loadedRef.current) return;
      const html = ed.getHTML();
      if (html !== lastSavedRef.current.content) {
        scheduleAutosave();
      }
    },
  });

  const editorRef = useRef(null);
  editorRef.current = editor;

  const persistDocument = useCallback(
    async (nextTitle, nextContent, { silent = false } = {}) => {
      if (!id || !doc || doc.accessRole === 'viewer') return;
      const trimmedTitle = (nextTitle || '').trim() || 'Untitled Document';
      if (
        trimmedTitle === lastSavedRef.current.title &&
        nextContent === lastSavedRef.current.content
      ) {
        setSaveState('saved');
        return;
      }

      setSaveState('saving');
      try {
        const { document: updated } = await api.updateDocument(id, {
          title: trimmedTitle,
          content: nextContent,
        });
        lastSavedRef.current = {
          title: updated.title,
          content: nextContent,
        };
        setDoc(updated);
        upsertDocument(updated);
        setTitle(updated.title);
        setSaveState('saved');
        if (!silent) {
          onNotify?.({ type: 'success', message: 'Document saved.' });
        }
      } catch (err) {
        setSaveState('error');
        onNotify?.({
          type: 'error',
          title: 'Failed to save',
          message: err.message,
        });
      }
    },
    [id, doc, onNotify]
  );

  persistRef.current = persistDocument;

  // Load document on mount / id change
  useEffect(() => {
    let active = true;
    loadedRef.current = false;
    setLoading(true);
    setError('');

    api
      .getDocument(id)
      .then(({ document: fetched }) => {
        if (!active) return;
        setDoc(fetched);
        setTitle(fetched.title);
        lastSavedRef.current = {
          title: fetched.title,
          content: fetched.content,
        };
        if (editor) {
          editor.commands.setContent(fetched.content || '<p></p>', false);
          editor.setEditable(fetched.accessRole !== 'viewer');
        }
        setSaveState('saved');
        loadedRef.current = true;
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, editor]);

  // Keep editor editable state synced if role changes
  useEffect(() => {
    if (editor && doc) {
      editor.setEditable(doc.accessRole !== 'viewer');
    }
  }, [editor, doc]);

  // Pagination is handled natively by PaginationExtension (ProseMirror Decorations).

  // Clean up any pending autosave timer on unmount
  useEffect(() => {
    return () => clearTimeout(autosaveTimerRef.current);
  }, []);

  // Ctrl+S / Cmd+S manual save shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!readOnly && editor) {
          clearTimeout(autosaveTimerRef.current);
          persistDocument(title, editor.getHTML(), { silent: false });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly, editor, title, persistDocument]);

  const handleTitleChange = (e) => {
    const next = e.target.value;
    setTitle(next);
    titleRef.current = next;
    scheduleAutosave();
  };

  const handleEditorContextMenu = useCallback(
    (e) => {
      if (!editor) return;
      e.preventDefault();

      const imgEl = e.target.closest?.('img');
      if (imgEl && editor.view) {
        let matchedPos = null;
        let matchedNode = null;
        try {
          const domPos = editor.view.posAtDOM(imgEl, 0);
          editor.state.doc.descendants((node, pos) => {
            if (matchedNode) return false;
            if (node.type.name === 'image') {
              const nodeDom = editor.view.nodeDOM(pos);
              if (nodeDom && nodeDom.contains(imgEl)) {
                matchedPos = pos;
                matchedNode = node;
                return false;
              }
            }
            if (pos === domPos && node.type.name === 'image') {
              matchedPos = pos;
              matchedNode = node;
              return false;
            }
            return true;
          });
        } catch {
          // ignore fallback
        }

        if (matchedNode && typeof matchedPos === 'number') {
          editor.commands.setNodeSelection(matchedPos);
          setContextMenu({
            type: 'image',
            x: e.clientX,
            y: e.clientY,
            imagePos: matchedPos,
            imageNode: matchedNode,
          });
          return;
        }
      }

      const hasTextSelection = !editor.state.selection.empty && !editor.state.selection.node;
      setContextMenu({
        type: hasTextSelection ? 'text' : 'page',
        x: e.clientX,
        y: e.clientY,
      });
    },
    [editor]
  );

  const handleExportMarkdown = () => {
    if (!editor || !doc) return;
    const md = `# ${title || doc.title}\n\n${turndown.turndown(editor.getHTML())}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (title || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${safeName || 'document'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    onNotify?.({ type: 'success', message: 'Exported as Markdown (.md).' });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          Loading document...
        </div>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <AlertCircle className="h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Unable to open document
        </h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          {error || 'This document may have been deleted or you do not have access.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to workspace
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Sticky top bar */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="group inline-flex shrink-0 items-center gap-2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              title="Back to workspace"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="h-4 w-4" />
              <Logo size="sm" showText={false} />
            </button>

            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={title}
                onChange={handleTitleChange}
                readOnly={readOnly}
                placeholder="Untitled Document"
                aria-label="Document title"
                className="w-full max-w-md truncate rounded-md border border-transparent px-1.5 py-0.5 text-base font-semibold text-slate-900 outline-none focus:border-indigo-300 focus:bg-slate-50 read-only:cursor-default"
              />
              <div className="flex items-center gap-2 px-1.5 text-[11px] text-slate-500">
                <RoleBadge role={doc.accessRole} />
                {saveState === 'saving' && (
                  <span className="inline-flex items-center gap-1 text-indigo-600">
                    <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                  </span>
                )}
                {saveState === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <Check className="h-3 w-3" /> Saved
                  </span>
                )}
                {saveState === 'unsaved' && (
                  <span className="text-amber-600">Unsaved changes</span>
                )}
                {saveState === 'error' && (
                  <span className="inline-flex items-center gap-1 text-rose-600">
                    <AlertCircle className="h-3 w-3" /> Error saving
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Collaborator avatars */}
            <div className="hidden items-center -space-x-1.5 pr-1 md:flex">
              <Avatar
                name={doc.owner.name}
                color={doc.owner.avatarColor}
                size="xs"
              />
              {doc.collaborators.slice(0, 3).map(({ user: c }) => (
                <Avatar key={c.id} name={c.name} color={c.avatarColor} size="xs" />
              ))}
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  clearTimeout(autosaveTimerRef.current);
                  persistDocument(title, editor?.getHTML() || '<p></p>', { silent: false });
                }}
                disabled={saveState === 'saving'}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                title="Save now (Ctrl+S)"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            )}

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 md:inline-flex"
              title="Export as Markdown (.md)"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 md:inline-flex"
              title="Print / Save as PDF"
              aria-label="Print document"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setAttachmentsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                attachmentsOpen
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              title="Attachments"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{doc.attachments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </div>

        <EditorToolbar
          editor={editor}
          readOnly={readOnly}
          onInsertImage={(file) => insertImageFile(editor, file)}
        />
      </header>

      {readOnly && (
        <div className="no-print flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          <Lock className="h-3.5 w-3.5" />
          <span>
            You have <strong>Viewer</strong> access to this document (read-only). Ask{' '}
            <strong>{doc.owner.name}</strong> for Editor permission to make changes.
          </span>
        </div>
      )}

      {/* Main editor + optional attachments drawer */}
      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto bg-slate-100 px-4 py-8 sm:px-8">
          {/* Word-sized US Letter paginated canvas (8.5in x 11in / 816px x 1056px) */}
          <div className="word-editor-shell" onContextMenu={handleEditorContextMenu}>
            {/* Stacked white paper sheet backgrounds */}
            <div className="no-print pointer-events-none flex flex-col" aria-hidden="true">
              {Array.from({ length: pageCount }).map((_, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && (
                    <div className="word-page-gap">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-400 shadow-sm">
                        Page {idx + 1}
                      </span>
                    </div>
                  )}
                  <div className="word-page-sheet">
                    <span className="absolute bottom-5 right-8 text-[11px] font-medium text-slate-400">
                      Page {idx + 1} of {pageCount}
                    </span>
                  </div>
                </React.Fragment>
              ))}
            </div>

            {/* Single continuous TipTap editor overlaid inside Word 1in (96px) margins */}
            <article
              ref={pageContentRef}
              className="print-surface absolute inset-x-0 top-0 z-10 px-6 py-[96px] sm:px-[96px]"
            >
              <EditorContent editor={editor} />
            </article>
          </div>

          <footer className="no-print mx-auto mt-5 flex max-w-[816px] items-center justify-between px-2 text-xs text-slate-500">
            <span>
              Owner: <strong className="font-medium text-slate-700">{doc.owner.name}</strong>
              {doc.lastEditedBy?.name ? ` · Last edited by ${doc.lastEditedBy.name}` : ''}
            </span>
            <span className="flex items-center gap-3">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'} · US Letter (8.5&quot; × 11&quot;)
              </span>
              <span>{doc.wordCount} words</span>
            </span>
          </footer>
        </main>

        <AttachmentsDrawer
          isOpen={attachmentsOpen}
          onClose={() => setAttachmentsOpen(false)}
          document={doc}
          readOnly={readOnly}
          onDocumentUpdated={setDoc}
          onNotify={onNotify}
        />
      </div>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        document={doc}
        onDocumentUpdated={(updated) => {
          setDoc(updated);
          upsertDocument(updated);
        }}
        onNotify={onNotify}
      />

      <input
        ref={contextImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && editor) insertImageFile(editor, file);
          if (contextImageInputRef.current) contextImageInputRef.current.value = '';
        }}
      />

      <EditorContextMenu
        menu={contextMenu}
        editor={editor}
        readOnly={readOnly}
        onClose={() => setContextMenu(null)}
        onInsertImageClick={() => contextImageInputRef.current?.click()}
        onSave={() => {
          clearTimeout(autosaveTimerRef.current);
          persistDocument(title, editor?.getHTML() || '<p></p>', { silent: false });
        }}
        onExportMarkdown={handleExportMarkdown}
        onPrint={() => window.print()}
        onNotify={onNotify}
      />
    </div>
  );
}
