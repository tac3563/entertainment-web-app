"use client";

import { useId, ViewTransition, type ReactNode } from "react";
import { useTappedFrame } from "@/hooks/use-tapped-frame";
import { MORPH_CLASS, morphName } from "@/lib/morph";

type MorphFrameProps = {
  itemKey: string;
  className: string;
  children: ReactNode;
};

/**
 * A card's image frame. Named for the view transition only once its card is tapped, so it morphs
 * into the title page's hero. It never animates otherwise (`default="none"`), e.g. on filter changes.
 */
export function MorphFrame({ itemKey, className, children }: MorphFrameProps) {
  const id = useId();
  const active = useTappedFrame() === id;
  return (
    <ViewTransition name={active ? morphName(itemKey) : undefined} share={MORPH_CLASS} default="none">
      <div data-morph-frame={id} className={className}>
        {children}
      </div>
    </ViewTransition>
  );
}
