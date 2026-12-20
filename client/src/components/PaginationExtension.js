import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const SHEET_HEIGHT = 1056; // 11in at 96dpi (MS Word US Letter)
export const GAP_HEIGHT = 28; // visual gap between paper sheets
export const MARGIN_Y = 96; // 1in top & bottom margin
export const PAGE_STRIDE = SHEET_HEIGHT + GAP_HEIGHT; // 1084px
export const WRITABLE_HEIGHT = SHEET_HEIGHT - MARGIN_Y * 2; // 864px

const paginationKey = new PluginKey('wordPagination');

function computeDecorations(view, onPageCountChange) {
  const { doc } = view.state;
  const decorations = [];
  let currentPage = 0;
  let y = 0;
  let prevMarginBottom = 0;
  let blockIndex = 0;

  doc.forEach((node, offset) => {
    const dom = view.nodeDOM(offset);
    let blockHeight = 0;
    let marginTop = 0;
    let marginBottom = 0;

    if (dom instanceof HTMLElement) {
      const style = window.getComputedStyle(dom);
      marginTop = parseFloat(style.marginTop) || 0;
      marginBottom = parseFloat(style.marginBottom) || 0;
      blockHeight = dom.getBoundingClientRect().height;
    }

    // Exact CSS vertical margin collapse between adjacent blocks
    const effectiveTopGap = blockIndex === 0 ? 0 : Math.max(prevMarginBottom, marginTop);
    const blockStart = y + effectiveTopGap;
    const blockEnd = blockStart + blockHeight;
    const pageStart = currentPage * PAGE_STRIDE;
    const pageEnd = pageStart + WRITABLE_HEIGHT;

    if (blockEnd > pageEnd + 1 && blockStart > pageStart + 4) {
      // Push this block straight to the top writable line of the next page.
      // Because the spacer div breaks margin collapse, account for this block's own marginTop too.
      const nextPageStart = (currentPage + 1) * PAGE_STRIDE;
      const spacerHeight = Math.max(1, Math.ceil(nextPageStart - y - marginTop));

      decorations.push(
        Decoration.widget(
          offset,
          () => {
            const spacer = document.createElement('div');
            spacer.className = 'word-page-spacer no-print';
            spacer.setAttribute('aria-hidden', 'true');
            spacer.style.height = `${spacerHeight}px`;
            spacer.style.pointerEvents = 'none';
            spacer.style.userSelect = 'none';
            spacer.style.display = 'block';
            spacer.style.width = '100%';
            return spacer;
          },
          { side: -1, ignoreSelection: true, key: `pg-${offset}-${spacerHeight}` }
        )
      );

      currentPage += 1;
      y = nextPageStart + blockHeight;
      prevMarginBottom = marginBottom;

      // Advance past extra pages if this single block is taller than one sheet
      while (y > currentPage * PAGE_STRIDE + WRITABLE_HEIGHT + 1) {
        currentPage += 1;
      }
    } else {
      y = blockEnd;
      prevMarginBottom = marginBottom;
      while (y > currentPage * PAGE_STRIDE + WRITABLE_HEIGHT + 1) {
        currentPage += 1;
      }
    }

    blockIndex += 1;
  });

  const totalPages = Math.max(1, currentPage + 1);
  if (typeof onPageCountChange === 'function') {
    onPageCountChange(totalPages);
  }

  return DecorationSet.create(doc, decorations);
}

export const PaginationExtension = Extension.create({
  name: 'wordPagination',

  addOptions() {
    return {
      onPageCountChange: null,
    };
  },

  addProseMirrorPlugins() {
    const onPageCountChange = this.options.onPageCountChange;

    return [
      new Plugin({
        key: paginationKey,
        state: {
          init() {
            return DecorationSet.empty;
          },
          apply(tr, oldSet) {
            const meta = tr.getMeta(paginationKey);
            if (meta) return meta;
            if (tr.docChanged) return oldSet.map(tr.mapping, tr.doc);
            return oldSet;
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
        view(editorView) {
          let rafId = null;
          let destroyed = false;

          const run = () => {
            if (destroyed || editorView.isDestroyed) return;
            const nextSet = computeDecorations(editorView, onPageCountChange);
            const tr = editorView.state.tr.setMeta(paginationKey, nextSet);
            editorView.dispatch(tr);
          };

          const schedule = () => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(run);
          };

          // Initial pagination + re-run when fonts/images settle
          schedule();
          const t1 = setTimeout(schedule, 150);
          const t2 = setTimeout(schedule, 500);

          const onResize = () => schedule();
          window.addEventListener('resize', onResize);

          // Listen for images loading inside the document
          const onLoadCapture = (e) => {
            if (e.target && e.target.tagName === 'IMG') {
              schedule();
            }
          };
          editorView.dom.addEventListener('load', onLoadCapture, true);

          return {
            update(view, prevState) {
              if (!prevState.doc.eq(view.state.doc)) {
                schedule();
              }
            },
            destroy() {
              destroyed = true;
              if (rafId) cancelAnimationFrame(rafId);
              clearTimeout(t1);
              clearTimeout(t2);
              window.removeEventListener('resize', onResize);
              editorView.dom.removeEventListener('load', onLoadCapture, true);
            },
          };
        },
      }),
    ];
  },
});
