import React, { useRef } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Code,
  Undo2,
  Redo2,
  Minus,
  Type,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
} from 'lucide-react';
import { Dropdown } from './Dropdown';

const TEXT_STYLE_OPTIONS = [
  {
    value: 'p',
    label: 'Normal text',
    description: 'Regular body copy',
    previewClass: 'text-xs font-medium text-slate-800',
    icon: Type,
  },
  {
    value: 'h1',
    label: 'Heading 1',
    description: 'Large section title',
    previewClass: 'text-sm font-bold text-slate-900',
    icon: Heading1,
  },
  {
    value: 'h2',
    label: 'Heading 2',
    description: 'Medium section header',
    previewClass: 'text-[13px] font-semibold text-slate-900',
    icon: Heading2,
  },
  {
    value: 'h3',
    label: 'Heading 3',
    description: 'Small subsection header',
    previewClass: 'text-xs font-semibold text-slate-800',
    icon: Heading3,
  },
];

function ToolbarButton({ onClick, active, disabled, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm transition-colors ${
        active
          ? 'bg-indigo-100 text-indigo-700'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function EditorToolbar({ editor, readOnly, onInsertImage }) {
  const imageInputRef = useRef(null);
  if (!editor) return null;

  const headingValue = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
    ? 'h2'
    : editor.isActive('heading', { level: 3 })
    ? 'h3'
    : 'p';

  const handleHeadingChange = (val) => {
    if (val === 'p') {
      editor.chain().focus().setParagraph().run();
    } else {
      const level = Number(val.slice(1));
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  return (
    <div className="no-print flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-4 py-2">
      <Dropdown
        value={headingValue}
        options={TEXT_STYLE_OPTIONS}
        onChange={handleHeadingChange}
        disabled={readOnly}
        ariaLabel="Text style"
        menuWidth="w-56"
        className="mr-1"
      />

      <div className="mx-1 h-5 w-px bg-slate-200" />

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        active={editor.isActive('bold')}
        disabled={readOnly}
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        active={editor.isActive('italic')}
        disabled={readOnly}
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        active={editor.isActive('underline')}
        disabled={readOnly}
        title="Underline (Ctrl+U)"
      >
        <Underline className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleStrike().run()}
        active={editor.isActive('strike')}
        disabled={readOnly}
        title="Strikethrough"
      >
        <Strikethrough className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-5 w-px bg-slate-200" />

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        active={editor.isActive('bulletList')}
        disabled={readOnly}
        title="Bullet list"
      >
        <List className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        active={editor.isActive('orderedList')}
        disabled={readOnly}
        title="Numbered list"
      >
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-5 w-px bg-slate-200" />

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        active={editor.isActive('blockquote')}
        disabled={readOnly}
        title="Blockquote"
      >
        <Quote className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        active={editor.isActive('codeBlock')}
        disabled={readOnly}
        title="Code block"
      >
        <Code className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        disabled={readOnly}
        title="Horizontal divider"
      >
        <Minus className="h-4 w-4" />
      </ToolbarButton>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && onInsertImage) onInsertImage(file);
          if (imageInputRef.current) imageInputRef.current.value = '';
        }}
      />
      <ToolbarButton
        onClick={() => imageInputRef.current?.click()}
        disabled={readOnly}
        title="Insert image (or paste screenshot with Ctrl+V)"
      >
        <ImagePlus className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-5 w-px bg-slate-200" />

      <ToolbarButton
        onClick={() => editor.chain().focus().undo().run()}
        disabled={readOnly || !editor.can().undo()}
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().redo().run()}
        disabled={readOnly || !editor.can().redo()}
        title="Redo (Ctrl+Y)"
      >
        <Redo2 className="h-4 w-4" />
      </ToolbarButton>
    </div>
  );
}
