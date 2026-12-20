"use client";

import { useLayoutEffect, useState, type ReactElement } from "react";

// Keep the last panel mounted only while its exit animation plays. Actions
// (including save and cancel) still run immediately in the owning component.
export function OverlayPresence({ children }: { children: ReactElement | false | null }) {
  const [previous, setPrevious] = useState<ReactElement | null>(null);
  useLayoutEffect(() => {
    if (children) {
      setPrevious(children);
      return;
    }
    if (!previous) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPrevious(null);
      return;
    }
    const timer = window.setTimeout(() => setPrevious(null), 150);
    return () => window.clearTimeout(timer);
  }, [children, previous]);

  if (!children && !previous) return null;
  return (
    <div className="overlay-motion contents" data-leaving={!children || undefined} inert={!children}
      onClickCapture={children ? undefined : blockRepeat}
      onSubmitCapture={children ? undefined : blockRepeat}>
      {children || previous}
    </div>
  );
}

function blockRepeat(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}
