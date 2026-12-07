"use client";
// Shared behaviour of the Paytable and Game Information dialogs.
import { useEffect, useRef, type KeyboardEvent, type RefObject } from "react";

/** Keeps the panel mounted and modal until its short exit has played. */
export function usePanelClose<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onClose: () => void
) {
  const closing = useRef<Animation | null>(null);
  useEffect(
    () => () => {
      if (closing.current) {
        closing.current.onfinish = null;
        closing.current.cancel();
        closing.current = null;
      }
    },
    []
  );
  return () => {
    if (closing.current) return;
    const node = ref.current;
    if (
      !node ||
      document.hidden ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose();
      return;
    }
    const animation = node.animate(
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: "0 6px" },
      ],
      { duration: 140, easing: "ease-in", fill: "forwards" }
    );
    closing.current = animation;
    animation.onfinish = () => {
      animation.onfinish = null;
      closing.current = null;
      onClose();
      animation.cancel();
    };
  };
}

/** Arrow keys, Home and End move between a tab list's tabs. */
export function tabKey(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  count: number
): number | null {
  let next: number;
  if (event.key === "ArrowRight") next = (index + 1) % count;
  else if (event.key === "ArrowLeft") next = (index + count - 1) % count;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = count - 1;
  else return null;
  event.preventDefault();
  return next;
}
