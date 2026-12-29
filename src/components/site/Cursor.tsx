"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE = "a, button, [role='button'], summary, label";
/** Over these the ring is hidden, so it never sits on top of text being typed or chosen. */
const TEXT_FIELDS = "input, select, textarea, [contenteditable='true']";

/** A soft gold ring that trails the pointer and grows over links. Desktop with a mouse only. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let x = 0;
    let y = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;

    const tick = () => {
      // Follows closely: a ring that trails far behind the pointer feels detached from it.
      cx += (x - cx) * 0.4;
      cy += (y - cy) * 0.4;
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: MouseEvent) => {
      if (!el.classList.contains("qp-cursor--on")) {
        cx = e.clientX;
        cy = e.clientY;
        el.classList.add("qp-cursor--on");
      }
      x = e.clientX;
      y = e.clientY;
      const target = e.target as Element | null;
      el.classList.toggle("qp-cursor--hover", !!target?.closest(INTERACTIVE));
      el.classList.toggle("qp-cursor--text", !!target?.closest(TEXT_FIELDS));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => el.classList.remove("qp-cursor--on");

    window.addEventListener("mousemove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return <div ref={ref} className="qp-cursor" aria-hidden="true" />;
}
