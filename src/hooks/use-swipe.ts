"use client";

import { useRef, useState, type DragEvent, type MouseEvent, type PointerEvent } from "react";

/** How far (px) a card has to be dragged to count as a vote. */
const THRESHOLD = 110;
/** How long the card takes to leave the screen, matching the CSS transition on it. */
export const SWIPE_OUT_MS = 220;

type Swipe = {
  /** Sideways drag in px: negative is no, positive is yes. */
  dx: number;
  /** Set while the card flies off after a vote. */
  leaving: "left" | "right" | null;
  dragging: boolean;
};

/**
 * Drag a card left for no or right for yes, with a mouse, pen or finger. Short drags snap back (and
 * a tap still clicks the card's link). Vertical scrolling is left to the browser (`touch-action: pan-y`).
 */
export function useSwipe(onSwipe: (yes: boolean) => void) {
  const [swipe, setSwipe] = useState<Swipe>({ dx: 0, leaving: null, dragging: false });
  const start = useRef<{ x: number; id: number } | null>(null);
  // Set once a press turns into a drag, and read by the click that follows it.
  const dragged = useRef(false);

  function finish(yes: boolean) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setSwipe({ dx: 0, leaving: null, dragging: false });
      return onSwipe(yes);
    }
    setSwipe({ dx: 0, leaving: yes ? "right" : "left", dragging: false });
    setTimeout(() => {
      setSwipe({ dx: 0, leaving: null, dragging: false });
      onSwipe(yes);
    }, SWIPE_OUT_MS);
  }

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || swipe.leaving) return;
      start.current = { x: event.clientX, id: event.pointerId };
      dragged.current = false;
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!start.current || start.current.id !== event.pointerId) return;
      const dx = event.clientX - start.current.x;
      // Only take over the pointer once it's clearly a drag, so taps and clicks still work.
      if (!dragged.current && Math.abs(dx) <= 8) return;
      if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
      dragged.current = true;
      setSwipe({ dx, leaving: null, dragging: true });
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!start.current || start.current.id !== event.pointerId) return;
      start.current = null;
      if (Math.abs(swipe.dx) >= THRESHOLD) return finish(swipe.dx > 0);
      setSwipe({ dx: 0, leaving: null, dragging: false });
    },
    onPointerCancel() {
      start.current = null;
      setSwipe({ dx: 0, leaving: null, dragging: false });
    },
    // The browser's own drag (of the card's image or link) would cancel the swipe.
    onDragStart(event: DragEvent<HTMLElement>) {
      event.preventDefault();
    },
    // A drag that ends over the card's link shouldn't also open it.
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (dragged.current) event.preventDefault();
    },
  };

  return { ...swipe, finish, handlers, threshold: THRESHOLD };
}
