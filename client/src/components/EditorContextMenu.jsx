import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Heading1,
  Heading2,
  Type,
  Minus,
  ImagePlus,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUp,
  ArrowDown,
  Download,
  Copy,
  Scissors,
  ClipboardPaste,
  Save,
  Printer,
  RemoveFormatting,
} from 'lucide-react';

function MenuSectionLabel({ children }) {
  return (
    <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      {children}
    </div>
  );
}

function MenuDivider() {
  return <div className="my-1 h-px bg-slate-100" />;
}

function MenuItem({ icon: Icon, label, shortcut, active, danger, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-4 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
        danger
          ? 'text-rose-600 hover:bg-rose-50'
          : active
          ? 'bg-indigo-50 text-indigo-700'
          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      <span className="flex items-center gap-2.5">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />}
        <span>{label}</span>
      </span>
      {shortcut && <span className="text-[10px] font-normal text-slate-400">{shortcut}</span>}
    </button>
  );
}

/**
 * Dynamic right-click context menu for SyncDraft editor.
 * type: 'image' | 'text' | 'page'
 */
export function EditorContextMenu({
  menu,
  editor,
  readOnly,
  onClose,
  onInsertImageClick,
  onSave,
  onExportMarkdown,
  onPrint,
  onNotify,
}) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ left: menu?.x || 0, top: menu?.y || 0 });

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 12;
    let left = menu.x;
    let top = menu.y;
    if (left + rect.width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - rect.width - pad);
    }
    if (top + rect.height > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - rect.height - pad);
    }
    setPosition({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menu, onClose]);

  if (!menu || !editor) return null;

  const run = (fn) => {
    fn?.();
    onClose();
  };

  // Image helpers
  const imageNode = menu.type === 'image' ? menu.imageNode : null;
  const imagePos = menu.type === 'image' ? menu.imagePos : null;

  const updateImageAttrs = (attrs) => {
    if (typeof imagePos !== 'number') return;
    editor
      .chain()
      .focus()
      .setNodeSelection(imagePos)
      .updateAttributes('image', attrs)
      .run();
  };

  const moveImage = (direction) => {
    if (typeof imagePos !== 'number' || !imageNode) return;
    const { doc } = editor.state;
    const $pos = doc.resolve(imagePos);
    const index = $pos.index(0);
    const nodeJSON = imageNode.toJSON();

    if (direction === 'up' && index > 0) {
      const prevNode = doc.child(index - 1);
      const prevStart = imagePos - prevNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: imagePos, to: imagePos + imageNode.nodeSize })
        .insertContentAt(prevStart, nodeJSON)
        .setNodeSelection(prevStart)
        .run();
    } else if (direction === 'down' && index < doc.childCount - 1) {
      const nextNode = doc.child(index + 1);
      const targetPos = imagePos + nextNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: imagePos, to: imagePos + imageNode.nodeSize })
        .insertContentAt(targetPos, nodeJSON)
        .setNodeSelection(targetPos)
        .run();
    }
  };

  const deleteImage = () => {
    if (typeof imagePos !== 'number' || !imageNode) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: imagePos, to: imagePos + imageNode.nodeSize })
      .run();
    onNotify?.({ type: 'info', title: 'Image removed', message: 'Deleted image from page.' });
  };

  const downloadImage = () => {
    if (!imageNode?.attrs?.src) return;
    const link = document.createElement('a');
    link.href = imageNode.attrs.src;
    link.download = imageNode.attrs.alt || 'syncdraft-image.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const copySelectedText = async () => {
    const sel = window.getSelection()?.toString() || '';
    if (!sel) return;
    try {
      await navigator.clipboard.writeText(sel);
      onNotify?.({ type: 'success', message: 'Copied selected text.' });
    } catch {
      document.execCommand('copy');
    }
  };

  const cutSelectedText = async () => {
    const sel = window.getSelection()?.toString() || '';
    if (!sel || readOnly) return;
    try {
      await navigator.clipboard.writeText(sel);
    } catch {
      // ignore fallback
    }
    editor.chain().focus().deleteSelection().run();
  };

  const pasteFromClipboard = async () => {
    if (readOnly) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        editor.chain().focus().insertContent(text).run();
      }
    } catch {
      onNotify?.({
        type: 'info',
        title: 'Use Ctrl+V to paste',
        message: 'Browser blocked direct clipboard read — press Ctrl+V to paste text or screenshots.',
      });
    }
  };

  return (
    <div
      ref={menuRef}
      style={{ left: position.left, top: position.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="no-print dropdown-enter fixed z-50 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl shadow-slate-900/15"
    >
      {/* IMAGE CONTEXT MENU */}
      {menu.type === 'image' && imageNode && (
        <>
          <MenuSectionLabel>Image</MenuSectionLabel>
          {!readOnly && (
            <>
              <div className="flex items-center gap-1 px-1.5 py-1">
                {[
                  { label: 'Left', align: 'left', icon: AlignLeft },
                  { label: 'Center', align: 'center', icon: AlignCenter },
                  { label: 'Right', align: 'right', icon: AlignRight },
                ].map(({ label, align, icon: Icon }) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => run(() => updateImageAttrs({ align }))}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                      (imageNode.attrs.align || 'left') === align
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 px-1.5 pb-1">
                {['25%', '50%', '75%', '100%'].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => run(() => updateImageAttrs({ width: w }))}
                    className={`flex-1 rounded-md py-1 text-[10px] font-semibold transition ${
                      imageNode.attrs.width === w
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>

              <MenuDivider />
              <MenuItem icon={ArrowUp} label="Move up" onClick={() => run(() => moveImage('up'))} />
              <MenuItem
                icon={ArrowDown}
                label="Move down"
                onClick={() => run(() => moveImage('down'))}
              />
            </>
          )}
          <MenuItem icon={Download} label="Download image" onClick={() => run(downloadImage)} />
          {!readOnly && (
            <>
              <MenuDivider />
              <MenuItem
                icon={Trash2}
                label="Delete image"
                danger
                onClick={() => run(deleteImage)}
              />
            </>
          )}
        </>
      )}

      {/* SELECTED TEXT CONTEXT MENU */}
      {menu.type === 'text' && (
        <>
          <MenuSectionLabel>Selection</MenuSectionLabel>
          <MenuItem icon={Copy} label="Copy" shortcut="Ctrl+C" onClick={() => run(copySelectedText)} />
          {!readOnly && (
            <>
              <MenuItem
                icon={Scissors}
                label="Cut"
                shortcut="Ctrl+X"
                onClick={() => run(cutSelectedText)}
              />
              <MenuDivider />
              <MenuSectionLabel>Format</MenuSectionLabel>
              <MenuItem
                icon={Bold}
                label="Bold"
                shortcut="Ctrl+B"
                active={editor.isActive('bold')}
                onClick={() => run(() => editor.chain().focus().toggleBold().run())}
              />
              <MenuItem
                icon={Italic}
                label="Italic"
                shortcut="Ctrl+I"
                active={editor.isActive('italic')}
                onClick={() => run(() => editor.chain().focus().toggleItalic().run())}
              />
              <MenuItem
                icon={Underline}
                label="Underline"
                shortcut="Ctrl+U"
                active={editor.isActive('underline')}
                onClick={() => run(() => editor.chain().focus().toggleUnderline().run())}
              />
              <MenuItem
                icon={Strikethrough}
                label="Strikethrough"
                active={editor.isActive('strike')}
                onClick={() => run(() => editor.chain().focus().toggleStrike().run())}
              />
              <MenuDivider />
              <MenuItem
                icon={Heading1}
                label="Heading 1"
                active={editor.isActive('heading', { level: 1 })}
                onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 1 }).run())}
              />
              <MenuItem
                icon={Heading2}
                label="Heading 2"
                active={editor.isActive('heading', { level: 2 })}
                onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 2 }).run())}
              />
              <MenuItem
                icon={Type}
                label="Normal text"
                active={editor.isActive('paragraph')}
                onClick={() => run(() => editor.chain().focus().setParagraph().run())}
              />
              <MenuItem
                icon={RemoveFormatting}
                label="Clear formatting"
                onClick={() => run(() => editor.chain().focus().unsetAllMarks().run())}
              />
            </>
          )}
        </>
      )}

      {/* PAGE / CURSOR CONTEXT MENU */}
      {menu.type === 'page' && (
        <>
          <MenuSectionLabel>Page</MenuSectionLabel>
          {!readOnly && (
            <>
              <MenuItem
                icon={ClipboardPaste}
                label="Paste"
                shortcut="Ctrl+V"
                onClick={() => run(pasteFromClipboard)}
              />
              <MenuItem
                icon={ImagePlus}
                label="Insert image"
                onClick={() => run(onInsertImageClick)}
              />
              <MenuItem
                icon={List}
                label="Bullet list"
                active={editor.isActive('bulletList')}
                onClick={() => run(() => editor.chain().focus().toggleBulletList().run())}
              />
              <MenuItem
                icon={ListOrdered}
                label="Numbered list"
                active={editor.isActive('orderedList')}
                onClick={() => run(() => editor.chain().focus().toggleOrderedList().run())}
              />
              <MenuItem
                icon={Quote}
                label="Blockquote"
                active={editor.isActive('blockquote')}
                onClick={() => run(() => editor.chain().focus().toggleBlockquote().run())}
              />
              <MenuItem
                icon={Minus}
                label="Insert divider"
                onClick={() => run(() => editor.chain().focus().setHorizontalRule().run())}
              />
              <MenuDivider />
              <MenuItem icon={Save} label="Save document" shortcut="Ctrl+S" onClick={() => run(onSave)} />
            </>
          )}
          <MenuItem icon={Download} label="Export as Markdown (.md)" onClick={() => run(onExportMarkdown)} />
          <MenuItem icon={Printer} label="Print / Save as PDF" shortcut="Ctrl+P" onClick={() => run(onPrint)} />
        </>
      )}
    </div>
  );
}
