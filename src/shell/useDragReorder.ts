import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveDropIndex } from './dragReorder';

interface UseDragReorderOptions {
  itemCount: number;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

/**
 * Unified Pointer-Event drag & touch-hold reorder hook.
 * Works on Desktop mouse grab, Mobile touch-hold (instant on grip with touch-action: none,
 * subtle haptic pulse), and Keyboard ArrowUp / ArrowDown when the grip handle is focused.
 */
export function useDragReorder({ itemCount, onReorder }: UseDragReorderOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLElement>>(new Map());
  const dragFromRef = useRef<number | null>(null);
  const dragOverRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const startYRef = useRef<number>(0);

  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const endDrag = useCallback(
    (commit: boolean) => {
      clearHold();
      const from = dragFromRef.current;
      const to = dragOverRef.current;
      dragFromRef.current = null;
      dragOverRef.current = null;
      setDraggingIdx(null);
      setOverIdx(null);
      if (commit && from !== null && to !== null && from !== to) {
        onReorder(from, to);
      }
    },
    [onReorder]
  );

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (dragFromRef.current === null) {
        // Cancel pending long-press if finger scrolled away before activation
        if (holdTimerRef.current !== null && Math.abs(e.clientY - startYRef.current) > 8) {
          clearHold();
        }
        return;
      }
      e.preventDefault();
      const rects: Array<{ top: number; height: number }> = [];
      for (let i = 0; i < itemCount; i += 1) {
        const el = itemRefs.current.get(i);
        if (el) {
          const r = el.getBoundingClientRect();
          rects.push({ top: r.top, height: r.height });
        } else {
          rects.push({ top: 0, height: 0 });
        }
      }
      const target = resolveDropIndex(e.clientY, rects, dragFromRef.current);
      dragOverRef.current = target;
      setOverIdx(target);
    };

    const handleUp = () => {
      if (dragFromRef.current !== null) {
        endDrag(true);
      } else {
        clearHold();
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      clearHold();
    };
  }, [endDrag, itemCount]);

  const beginDrag = (idx: number) => {
    dragFromRef.current = idx;
    dragOverRef.current = idx;
    setDraggingIdx(idx);
    setOverIdx(idx);
    try {
      navigator.vibrate?.(12);
    } catch {
      // ignore unsupported vibrate
    }
  };

  const getItemProps = (idx: number) => ({
    ref: (el: HTMLElement | null) => {
      if (el) itemRefs.current.set(idx, el);
      else itemRefs.current.delete(idx);
    },
    'data-dragging': draggingIdx === idx ? 'true' : undefined,
    className:
      draggingIdx === idx
        ? 'ring-2 ring-emerald-500/60 scale-[1.01] opacity-95 shadow-lg relative z-10 transition-transform'
        : overIdx !== null && draggingIdx !== null && overIdx === idx && draggingIdx !== idx
        ? draggingIdx < idx
          ? 'border-b-2 !border-b-emerald-400 transition-colors'
          : 'border-t-2 !border-t-emerald-400 transition-colors'
        : '',
  });

  const getHandleProps = (idx: number, label: string) => ({
    type: 'button' as const,
    role: 'button' as const,
    'aria-label': `Drag to reorder ${label}`,
    title: 'Drag to reorder (or press ↑/↓)',
    style: { touchAction: 'none' as const },
    onPointerDown: (e: React.PointerEvent) => {
      if (itemCount < 2) return;
      e.stopPropagation();
      startYRef.current = e.clientY;
      if (e.pointerType === 'touch') {
        clearHold();
        holdTimerRef.current = window.setTimeout(() => {
          holdTimerRef.current = null;
          beginDrag(idx);
        }, 140);
      } else {
        e.preventDefault();
        beginDrag(idx);
      }
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowUp' && idx > 0) {
        e.preventDefault();
        onReorder(idx, idx - 1);
      } else if (e.key === 'ArrowDown' && idx < itemCount - 1) {
        e.preventDefault();
        onReorder(idx, idx + 1);
      }
    },
  });

  return {
    containerRef,
    draggingIdx,
    overIdx,
    getItemProps,
    getHandleProps,
  };
}
