import { useEffect } from 'react';

let lockCount = 0;
let savedOverflowY = '';
let savedPaddingRight = '';

/**
 * Locks scrolling strictly on document.documentElement (<html>), never touching document.body.
 * With `html, body { overflow-x: clip }`, setting overflow on body turns body into a separate
 * scroll container (scrollTop = 0) and pulls sticky Navigation Drawer / Header to document top.
 * Locking <html> preserves window.scrollY and keeps sticky chrome pinned to the visible viewport.
 */
export function lockViewportScroll(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => undefined;
  }
  const root = document.documentElement;
  if (lockCount === 0) {
    savedOverflowY = root.style.overflowY;
    savedPaddingRight = root.style.paddingRight;
    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    root.style.overflowY = 'hidden';
    if (scrollbarWidth > 0) {
      root.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  lockCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      root.style.overflowY = savedOverflowY;
      root.style.paddingRight = savedPaddingRight;
    }
  };
}

export function useViewportScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    return lockViewportScroll();
  }, [locked]);
}
