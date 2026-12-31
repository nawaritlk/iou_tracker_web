"use client";

import { useEffect, useRef, useState } from "react";

// Runs from 0 to the target on mount, then from the current value to each new target
export function useTween(target: number, duration = 1200): number {
  const [value, setValue] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const from = current.current;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const x = instant ? 1 : Math.min(1, (now - start) / duration);
      current.current = x < 1 ? from + (target - from) * (1 - (1 - x) ** 3) : target;
      setValue(current.current);
      if (x < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value; // unrounded, so arcs move smoothly
}

// whole baht while moving, the exact amount (with satang) at the end
export const tweenedAmount = (shown: number, target: number) =>
  shown === target ? target : Math.round(shown);
