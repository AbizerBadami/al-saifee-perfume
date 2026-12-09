// useCarousel.ts — custom hook for HeroSlideshow
// Handles: auto-advance (resetting timer on manual nav), pause-on-hover/focus,
// swipe/drag without hijacking clicks, keyboard Left/Right navigation, and reduced-motion.

import { useState, useEffect, useRef, useCallback } from 'react';
import { SLIDE_INTERVAL_MS } from './constants';

export interface UseCarouselReturn {
  current: number;
  total: number;
  isAnimating: boolean;
  reducedMotion: boolean;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  pause: () => void;
  resume: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  dragHandlers: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerCancel: () => void;
  };
}

const DRAG_THRESHOLD = 45;

export function useCarousel(total: number): UseCarouselReturn {
  const [current, setCurrent] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const reducedMotion =
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  const goTo = useCallback(
    (index: number) => {
      const target = ((index % total) + total) % total;
      setCurrent(target);
      if (!reducedMotion) {
        setIsAnimating(true);
        setTimeout(() => setIsAnimating(false), 500);
      }
    },
    [total, reducedMotion],
  );

  const next = useCallback(() => goTo(current + 1), [goTo, current]);
  const prev = useCallback(() => goTo(current - 1), [goTo, current]);

  const pause = useCallback(() => setIsPaused(true), []);
  const resume = useCallback(() => setIsPaused(false), []);

  // Auto-advance — resets cleanly whenever `current` or `isPaused` changes
  useEffect(() => {
    if (reducedMotion || isPaused || total <= 1) return;
    const id = setTimeout(() => {
      setCurrent((c) => (c + 1) % total);
    }, SLIDE_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [current, isPaused, total, reducedMotion]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      }
    },
    [next, prev],
  );

  // Swipe handlers without setPointerCapture so links/buttons always remain clickable
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button')) {
      dragStart.current = null;
      return;
    }
    dragStart.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragStart.current) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      dragStart.current = null;
      if (Math.abs(dx) >= DRAG_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        dx < 0 ? next() : prev();
      }
    },
    [next, prev],
  );

  const onPointerCancel = useCallback(() => {
    dragStart.current = null;
  }, []);

  return {
    current,
    total,
    isAnimating,
    reducedMotion,
    goTo,
    next,
    prev,
    pause,
    resume,
    onKeyDown,
    dragHandlers: { onPointerDown, onPointerUp, onPointerCancel },
  };
}
