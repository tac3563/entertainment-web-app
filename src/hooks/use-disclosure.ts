"use client";

import { useEffect, useId, useRef, useState } from "react";

type DisclosureOptions = {
  /** Re-runs the focus move when the panel's contents change, e.g. a menu switching to a form. */
  focusKey?: string;
  /**
   * Show the panel in the browser's top layer (the Popover API), placed under the button. For panels
   * inside something that clips them, like the title page's hero, which hides its overflow.
   */
  popover?: boolean;
};

const GAP = 8;

/**
 * A button that opens a panel (a dropdown, a popover): focus moves into the panel when it opens,
 * and Escape or a click outside closes it, with Escape returning focus to the button.
 * The panel's first `[data-autofocus]` element gets focus, or else its first link, button or input.
 */
export function useDisclosure({ focusKey, popover = false }: DisclosureOptions = {}) {
  const [expanded, setExpanded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // A popover panel is shown and placed before focus moves into it (it can't take focus while hidden).
  useEffect(() => {
    const panel = panelRef.current;
    const button = buttonRef.current;
    if (!popover || !panel || !button) return;
    if (!expanded) {
      if (panel.matches(":popover-open")) panel.hidePopover();
      return;
    }
    panel.showPopover();

    // Under the button (or above it, when there's no room below), lined up with its right edge, and
    // kept on screen: a fixed panel that runs off the screen can't be scrolled to.
    function place() {
      if (!panel || !button) return;
      const rect = button.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = panel;
      const left = Math.min(Math.max(GAP, rect.right - width), window.innerWidth - width - GAP);
      const below = rect.bottom + GAP;
      const above = rect.top - GAP - height;
      const top = below + height <= window.innerHeight || above < GAP ? below : above;
      panel.style.top = `${Math.max(GAP, Math.min(top, window.innerHeight - height - GAP))}px`;
      panel.style.left = `${left}px`;
    }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [expanded, popover]);

  useEffect(() => {
    if (!expanded) return;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus], a, button, input")?.focus();
  }, [expanded, focusKey]);

  useEffect(() => {
    if (!expanded) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setExpanded(false);
      buttonRef.current?.focus();
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setExpanded(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [expanded]);

  function close({ returnFocus = true } = {}) {
    setExpanded(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  return {
    expanded,
    open: () => setExpanded(true),
    close,
    /** Spread onto the button that opens the panel. */
    buttonProps: { ref: buttonRef, "aria-expanded": expanded, "aria-controls": panelId },
    /** Spread onto the panel. */
    panelProps: popover
      ? { ref: panelRef, id: panelId, popover: "manual" as const }
      : { ref: panelRef, id: panelId, hidden: !expanded },
  };
}
