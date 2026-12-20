import React, { useRef, useState } from 'react';
import Image from '@tiptap/extension-image';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Trash2,
} from 'lucide-react';

/**
 * Compute top-level document block targets so dragging an image shows a
 * crisp horizontal insertion line between blocks (never overlapping text).
 */
function findDropTargets(editor, editorEl, excludePos) {
  const targets = [];
  const { doc } = editor.state;
  const editorRect = editorEl.getBoundingClientRect();

  doc.forEach((child, offset) => {
    if (offset === excludePos) return;
    const dom = editor.view.nodeDOM(offset);
    if (!dom || !(dom instanceof HTMLElement)) return;
    const rect = dom.getBoundingClientRect();
    targets.push({
      pos: offset,
      endPos: offset + child.nodeSize,
      top: rect.top - editorRect.top,
      bottom: rect.bottom - editorRect.top,
      midY: rect.top - editorRect.top + rect.height / 2,
    });
  });

  return targets;
}

function createGuideOverlay(editorEl) {
  const layer = document.createElement('div');
  layer.className = 'no-print';
  layer.style.position = 'absolute';
  layer.style.inset = '0';
  layer.style.pointerEvents = 'none';
  layer.style.zIndex = '40';

  // Horizontal drop-line between blocks
  const hLine = document.createElement('div');
  hLine.style.position = 'absolute';
  hLine.style.left = '0';
  hLine.style.right = '0';
  hLine.style.height = '3px';
  hLine.style.borderRadius = '9999px';
  hLine.style.background = '#4F46E5';
  hLine.style.boxShadow = '0 0 0 3px rgba(79, 70, 229, 0.16)';
  hLine.style.display = 'none';

  // End dots on horizontal drop line
  const dotL = document.createElement('span');
  dotL.style.position = 'absolute';
  dotL.style.left = '-4px';
  dotL.style.top = '-3.5px';
  dotL.style.width = '10px';
  dotL.style.height = '10px';
  dotL.style.borderRadius = '9999px';
  dotL.style.background = '#4F46E5';
  dotL.style.border = '2px solid #ffffff';
  hLine.appendChild(dotL);

  // Alignment label pill on horizontal drop line
  const badge = document.createElement('span');
  badge.style.position = 'absolute';
  badge.style.top = '-24px';
  badge.style.padding = '2px 8px';
  badge.style.borderRadius = '9999px';
  badge.style.background = '#4F46E5';
  badge.style.color = '#ffffff';
  badge.style.fontSize = '10px';
  badge.style.fontWeight = '600';
  badge.style.whiteSpace = 'nowrap';
  badge.style.boxShadow = '0 2px 6px rgba(15, 23, 42, 0.18)';
  hLine.appendChild(badge);

  // Vertical alignment snap guide line (left / center / right)
  const vLine = document.createElement('div');
  vLine.style.position = 'absolute';
  vLine.style.top = '0';
  vLine.style.bottom = '0';
  vLine.style.width = '1.5px';
  vLine.style.borderLeft = '1.5px dashed rgba(79, 70, 229, 0.55)';
  vLine.style.display = 'none';

  layer.appendChild(vLine);
  layer.appendChild(hLine);

  const prevPos = editorEl.style.position;
  if (!prevPos || prevPos === 'static') {
    editorEl.style.position = 'relative';
  }
  editorEl.appendChild(layer);

  return {
    update({ lineY, align, visible }) {
      if (!visible) {
        hLine.style.display = 'none';
        vLine.style.display = 'none';
        return;
      }
      hLine.style.display = 'block';
      hLine.style.top = `${lineY}px`;

      vLine.style.display = 'block';
      if (align === 'left') {
        vLine.style.left = '0';
        vLine.style.right = 'auto';
        vLine.style.transform = 'none';
        badge.style.left = '12px';
        badge.style.right = 'auto';
        badge.style.transform = 'none';
        badge.textContent = 'Align Left · Drop here';
      } else if (align === 'right') {
        vLine.style.left = 'auto';
        vLine.style.right = '0';
        vLine.style.transform = 'none';
        badge.style.left = 'auto';
        badge.style.right = '12px';
        badge.style.transform = 'none';
        badge.textContent = 'Align Right · Drop here';
      } else {
        vLine.style.left = '50%';
        vLine.style.right = 'auto';
        vLine.style.transform = 'translateX(-50%)';
        badge.style.left = '50%';
        badge.style.right = 'auto';
        badge.style.transform = 'translateX(-50%)';
        badge.textContent = 'Align Center · Drop here';
      }
    },
    destroy() {
      layer.remove();
    },
  };
}

function ResizableImageView({
  node,
  updateAttributes,
  selected,
  deleteNode,
  editor,
  getPos,
}) {
  const containerRef = useRef(null);
  const imgRef = useRef(null);
  const [resizing, setResizing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [liveWidth, setLiveWidth] = useState(null);

  const isEditable = editor?.isEditable ?? false;
  const width = liveWidth ?? node.attrs.width;
  const align = node.attrs.align || 'left';

  const alignWrapperClass =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
      ? 'justify-end'
      : 'justify-start';

  const toolbarAlignClass =
    align === 'right'
      ? 'right-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  const startResize = (e, direction) => {
    if (!isEditable) return;
    e.preventDefault();
    e.stopPropagation();

    const imgEl = imgRef.current;
    const editorEl = containerRef.current?.closest('.ProseMirror');
    if (!imgEl) return;

    const startX = e.clientX;
    const startWidth = imgEl.getBoundingClientRect().width;
    const maxWidth = editorEl
      ? Math.max(240, editorEl.getBoundingClientRect().width - 16)
      : 640;

    setResizing(true);

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const factor = direction.includes('left') ? -1 : 1;
      const nextWidth = Math.round(
        Math.min(maxWidth, Math.max(80, startWidth + deltaX * factor))
      );
      setLiveWidth(`${nextWidth}px`);
    };

    const onMouseUp = (upEvent) => {
      const deltaX = upEvent.clientX - startX;
      const factor = direction.includes('left') ? -1 : 1;
      const finalWidth = Math.round(
        Math.min(maxWidth, Math.max(80, startWidth + deltaX * factor))
      );
      setResizing(false);
      setLiveWidth(null);
      updateAttributes({ width: `${finalWidth}px` });
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  /**
   * Snap-to-alignment drag: shows horizontal block-drop guide between paragraphs
   * AND vertical Left / Center / Right snap guide so images never collide with text.
   */
  const startSnapDrag = (e) => {
    if (!isEditable || e.button !== 0 || typeof getPos !== 'function') return;
    e.preventDefault();
    e.stopPropagation();

    const currentPos = getPos();
    editor.commands.setNodeSelection(currentPos);

    const editorEl = containerRef.current?.closest('.ProseMirror');
    if (!editorEl) return;

    const editorRect = editorEl.getBoundingClientRect();
    const targets = findDropTargets(editor, editorEl, currentPos);
    const overlay = createGuideOverlay(editorEl);

    let pendingAlign = align;
    let pendingTargetPos = null;
    let hasMoved = false;

    const startX = e.clientX;
    const startY = e.clientY;

    const computeSnap = (clientX, clientY) => {
      const relX = (clientX - editorRect.left) / Math.max(1, editorRect.width);
      const nextAlign = relX < 0.33 ? 'left' : relX > 0.67 ? 'right' : 'center';

      const relY = clientY - editorRect.top;
      if (!targets.length) {
        return {
          align: nextAlign,
          lineY: Math.max(0, Math.min(editorRect.height, relY)),
          targetPos: null,
        };
      }

      // Snap to nearest block boundary (top of first, between blocks, or bottom of last)
      let chosen = targets[0];
      let insertBefore = true;
      for (const t of targets) {
        if (relY < t.midY) {
          chosen = t;
          insertBefore = true;
          break;
        }
        chosen = t;
        insertBefore = false;
      }

      return {
        align: nextAlign,
        lineY: insertBefore ? Math.max(0, chosen.top - 6) : chosen.bottom + 6,
        targetPos: insertBefore ? chosen.pos : chosen.endPos,
      };
    };

    const onMouseMove = (moveEvent) => {
      if (
        !hasMoved &&
        Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 5
      ) {
        return;
      }
      hasMoved = true;
      setDragging(true);

      const snap = computeSnap(moveEvent.clientX, moveEvent.clientY);
      pendingAlign = snap.align;
      pendingTargetPos = snap.targetPos;

      overlay.update({
        lineY: snap.lineY,
        align: snap.align,
        visible: true,
      });
    };

    const onMouseUp = () => {
      overlay.destroy();
      setDragging(false);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);

      if (!hasMoved) return;

      const latestPos = getPos();
      const nodeSize = node.nodeSize;
      const updatedJSON = {
        ...node.toJSON(),
        attrs: {
          ...node.attrs,
          align: pendingAlign,
          x: 0,
          y: 0,
        },
      };

      // Only align if no other block target exists
      if (pendingTargetPos === null || pendingTargetPos === latestPos || pendingTargetPos === latestPos + nodeSize) {
        updateAttributes({ align: pendingAlign, x: 0, y: 0 });
        return;
      }

      const insertAfterDelete =
        pendingTargetPos > latestPos ? pendingTargetPos - nodeSize : pendingTargetPos;

      editor
        .chain()
        .focus()
        .deleteRange({ from: latestPos, to: latestPos + nodeSize })
        .insertContentAt(insertAfterDelete, updatedJSON)
        .setNodeSelection(insertAfterDelete)
        .run();
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const moveBlock = (direction) => {
    if (!isEditable || typeof getPos !== 'function') return;
    const pos = getPos();
    const { state } = editor;
    const { doc } = state;
    const nodeJSON = {
      ...node.toJSON(),
      attrs: { ...node.attrs, x: 0, y: 0 },
    };
    const $pos = doc.resolve(pos);
    const index = $pos.index(0);

    if (direction === 'up' && index > 0) {
      const prevNode = doc.child(index - 1);
      const prevStart = pos - prevNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: pos, to: pos + node.nodeSize })
        .insertContentAt(prevStart, nodeJSON)
        .setNodeSelection(prevStart)
        .run();
    } else if (direction === 'down' && index < doc.childCount - 1) {
      const nextNode = doc.child(index + 1);
      const targetPos = pos + nextNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: pos, to: pos + node.nodeSize })
        .insertContentAt(targetPos, nodeJSON)
        .setNodeSelection(targetPos)
        .run();
    }
  };

  const widthStyle = width ? { width } : { width: '100%' };
  const presets = [
    { label: '25%', value: '25%' },
    { label: '50%', value: '50%' },
    { label: '75%', value: '75%' },
    { label: '100%', value: '100%' },
  ];

  return (
    <NodeViewWrapper
      ref={containerRef}
      className={`relative my-4 flex w-full ${alignWrapperClass}`}
    >
      <div
        style={widthStyle}
        className={`relative inline-block max-w-full transition-opacity ${
          dragging ? 'opacity-45' : 'opacity-100'
        } ${
          selected && isEditable
            ? 'z-20 rounded-xl ring-2 ring-indigo-500 ring-offset-2'
            : ''
        }`}
      >
        <img
          ref={imgRef}
          src={node.attrs.src}
          alt={node.attrs.alt || 'Document image'}
          title={node.attrs.title || undefined}
          draggable={false}
          onMouseDown={startSnapDrag}
          className={`!m-0 block h-auto w-full select-none rounded-xl border border-slate-200 shadow-sm ${
            isEditable ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        />

        {/* Single-row floating toolbar anchored cleanly above image (never wraps!) */}
        {selected && isEditable && !dragging && (
          <div
            contentEditable={false}
            className={`no-print absolute -top-12 ${toolbarAlignClass} z-30 flex w-max items-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-1.5 py-1 shadow-xl shadow-slate-900/10`}
          >
            <span
              onMouseDown={startSnapDrag}
              className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
              title="Drag to align & snap between paragraphs"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>

            <button
              type="button"
              onClick={() => moveBlock('up')}
              className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              title="Move image above previous paragraph"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveBlock('down')}
              className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              title="Move image below next paragraph"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>

            <span className="mx-1 h-4 w-px shrink-0 bg-slate-200" />

            <button
              type="button"
              onClick={() => updateAttributes({ align: 'left', x: 0, y: 0 })}
              className={`shrink-0 rounded-lg p-1.5 transition ${
                align === 'left'
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Align left"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'center', x: 0, y: 0 })}
              className={`shrink-0 rounded-lg p-1.5 transition ${
                align === 'center'
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Align center"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'right', x: 0, y: 0 })}
              className={`shrink-0 rounded-lg p-1.5 transition ${
                align === 'right'
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Align right"
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>

            <span className="mx-1 h-4 w-px shrink-0 bg-slate-200" />

            {presets.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateAttributes({ width: preset.value })}
                className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  width === preset.value
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                title={`Set width to ${preset.label}`}
              >
                {preset.label}
              </button>
            ))}

            <span className="mx-1 h-4 w-px shrink-0 bg-slate-200" />

            <button
              type="button"
              onClick={deleteNode}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              title="Remove image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Live size badge while resizing corner */}
        {resizing && liveWidth && (
          <span className="no-print pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
            {liveWidth}
          </span>
        )}

        {/* Corner resize handles */}
        {isEditable && (selected || resizing) && !dragging && (
          <>
            <button
              type="button"
              draggable={false}
              onMouseDown={(e) => startResize(e, 'top-left')}
              aria-label="Resize image from top left"
              className="no-print absolute -left-1.5 -top-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-indigo-600 bg-white shadow"
            />
            <button
              type="button"
              draggable={false}
              onMouseDown={(e) => startResize(e, 'top-right')}
              aria-label="Resize image from top right"
              className="no-print absolute -right-1.5 -top-1.5 h-3.5 w-3.5 cursor-nesw-resize rounded-full border-2 border-indigo-600 bg-white shadow"
            />
            <button
              type="button"
              draggable={false}
              onMouseDown={(e) => startResize(e, 'bottom-left')}
              aria-label="Resize image from bottom left"
              className="no-print absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 cursor-nesw-resize rounded-full border-2 border-indigo-600 bg-white shadow"
            />
            <button
              type="button"
              draggable={false}
              onMouseDown={(e) => startResize(e, 'bottom-right')}
              aria-label="Resize image from bottom right"
              className="no-print absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-indigo-600 bg-white shadow"
            />
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const ResizableImage = Image.extend({
  draggable: false,

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute('width') || element.style.width || null,
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return { width: attributes.width };
        },
      },
      align: {
        default: 'left',
        parseHTML: (element) => element.getAttribute('data-align') || 'left',
        renderHTML: (attributes) => {
          if (!attributes.align) return {};
          return { 'data-align': attributes.align };
        },
      },
      x: {
        default: 0,
        parseHTML: () => 0,
        renderHTML: () => ({}),
      },
      y: {
        default: 0,
        parseHTML: () => 0,
        renderHTML: () => ({}),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});
