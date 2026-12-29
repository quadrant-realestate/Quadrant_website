"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Pixels the pointer must travel before a press counts as a drag (and the click is swallowed). */
const DRAG_THRESHOLD = 6;
/** Vertical scroll (px) it takes to move the pinned gallery on by one card. Kept short so six projects don't need pages of scrolling. */
const STEP_MIN = 190;
const STEP_VIEWPORT_FACTOR = 0.4;
/** Gap (px) below which a final, near-zero step is folded into the one before it. */
const TINY_STEP = 40;
/** Share of the remaining distance the rail covers each frame (higher = snappier). */
const EASE = 0.2;
/** A height change smaller than this (px) is a phone toolbar sliding in or out, not a layout change worth re-measuring. */
const HEIGHT_NOISE = 8;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const pad = (n: number) => String(n).padStart(2, "0");

type Nav = { index: number; total: number; scrollable: boolean; atStart: boolean; atEnd: boolean };
const INITIAL_NAV: Nav = { index: 1, total: 1, scrollable: false, atStart: true, atEnd: false };

/**
 * Sideways project gallery. The cards are plain children (server-rendered links).
 *
 * Normally it is "pinned": the section stays on screen while the page scrolls, and each step of vertical
 * scrolling slides the rail on to the next card. The slide is a GPU transform (no layout work per frame), the
 * counter and progress bar are updated without re-rendering React, and resizes that only change the height (a
 * phone's address bar hiding) are ignored, so it stays smooth on real devices. People who ask for reduced motion,
 * and screens where everything already fits, get a plain horizontally scrolling row (mouse drag, swipe, arrows).
 */
export function ProjectGallery({ children, label }: { children: React.ReactNode; label: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const sticky = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startLeft: 0 });
  const geo = useRef({ positions: [0], cardAt: [1], steps: 0, stepPx: STEP_MIN, outerTop: 0, stickyTop: 0 });
  const pinnedRef = useRef(false);
  const [pinned, setPinned] = useState(false);
  const [cssDriven, setCssDriven] = useState(false);
  const cssRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [nav, setNav] = useState<Nav>(INITIAL_NAV);

  /** Only touch React state when something the screen shows actually changed. */
  const publish = useCallback((next: Nav) => {
    setNav((prev) =>
      prev.index === next.index &&
      prev.total === next.total &&
      prev.scrollable === next.scrollable &&
      prev.atStart === next.atStart &&
      prev.atEnd === next.atEnd
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    const el = track.current;
    const railEl = rail.current;
    const outerEl = outer.current;
    const stickyEl = sticky.current;
    if (!el || !railEl || !outerEl || !stickyEl) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let current = 0;
    let target = 0;
    let lastWidth = window.innerWidth;
    let lastStickyHeight = 0;

    const setBar = (p: number) => {
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };

    /** Native (unpinned) mode: read the position from the row's own scrolling. */
    const readNative = () => {
      const max = el.scrollWidth - el.clientWidth;
      const cards = Array.from(railEl.children) as HTMLElement[];
      let nearest = 0;
      let best = Infinity;
      cards.forEach((card, i) => {
        const d = Math.abs(card.offsetLeft - el.scrollLeft);
        if (d < best) {
          best = d;
          nearest = i;
        }
      });
      setBar(max > 0 ? clamp(el.scrollLeft / max, 0, 1) : 0);
      publish({
        index: nearest + 1,
        total: cards.length,
        scrollable: max > 4,
        atStart: el.scrollLeft < 4,
        atEnd: max - el.scrollLeft < 4,
      });
    };

    /** Pinned mode: turn the page's scroll position into where the rail should be. */
    const progress = () => {
      const g = geo.current;
      const travel = g.steps * g.stepPx;
      return travel > 0 ? clamp((window.scrollY + g.stickyTop - g.outerTop) / travel, 0, 1) : 0;
    };

    const tick = () => {
      current += (target - current) * EASE;
      if (Math.abs(target - current) < 0.3) current = target;
      railEl.style.transform = `translate3d(${-current}px, 0, 0)`;
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };

    const update = () => {
      if (!pinnedRef.current) return;
      const g = geo.current;
      const p = progress();
      const k = p * g.steps;
      const i = Math.min(g.steps - 1, Math.floor(k));
      target = g.positions[i] + (g.positions[i + 1] - g.positions[i]) * smooth(k - i);
      setBar(p);
      publish({
        index: g.cardAt[Math.round(k)] ?? 1,
        total: railEl.children.length,
        scrollable: true,
        atStart: p < 0.001,
        atEnd: p > 0.999,
      });
      if (!cssRef.current && !raf) raf = requestAnimationFrame(tick);
    };

    /** Work out the card positions and how tall the section must be to scroll through them. */
    const measure = () => {
      const cs = getComputedStyle(el);
      const contentWidth = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const max = railEl.offsetWidth - contentWidth;
      const cards = Array.from(railEl.children) as HTMLElement[];
      // Touch screens scroll the page on the browser's own thread, so a script-driven rail lags a frame behind it
      // and shakes. There the browser slides the rail itself (a scroll-linked CSS animation, see home.css); a phone
      // whose browser can't do that gets the native swipe row instead.
      const touch = window.matchMedia("(pointer: coarse)").matches;
      const css = touch && typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");
      if (reduce || (touch && !css) || cards.length === 0 || max <= 4) {
        pinnedRef.current = false;
        cssRef.current = false;
        setCssDriven(false);
        setPinned(false);
        railEl.style.removeProperty("--qp-max");
        railEl.style.removeProperty("--qp-from");
        railEl.style.removeProperty("--qp-to");
        outerEl.style.height = "";
        railEl.style.transform = "";
        readNative();
        return;
      }
      const offsets = cards.map((c) => c.offsetLeft);
      const positions = offsets.filter((o) => o < max - TINY_STEP);
      positions.push(max);
      const cardAt = positions.map((p) => Math.max(1, offsets.findIndex((o) => o >= p - 4) + 1 || cards.length));
      const steps = positions.length - 1;
      const stepPx = Math.max(STEP_MIN, window.innerHeight * STEP_VIEWPORT_FACTOR);

      pinnedRef.current = true;
      setPinned(true);
      lastStickyHeight = stickyEl.offsetHeight;
      outerEl.style.height = `${lastStickyHeight + steps * stepPx}px`;
      geo.current = {
        positions,
        cardAt,
        steps,
        stepPx,
        outerTop: outerEl.getBoundingClientRect().top + window.scrollY,
        stickyTop: Number.parseFloat(getComputedStyle(stickyEl).top) || 0,
      };
      current = target = 0;
      cssRef.current = css;
      setCssDriven(css);
      railEl.style.transform = "";
      if (css) {
        const from = geo.current.outerTop - geo.current.stickyTop;
        railEl.style.setProperty("--qp-max", `${max}px`);
        railEl.style.setProperty("--qp-from", `${from}px`);
        railEl.style.setProperty("--qp-to", `${from + steps * stepPx}px`);
      } else {
        railEl.style.removeProperty("--qp-max");
      }
      update();
    };

    const onScroll = () => {
      if (pinnedRef.current) update();
    };
    const onNativeScroll = () => {
      if (!pinnedRef.current) readNative();
    };
    // Phones fire resize whenever the address bar slides away; only a change of width is a real new layout.
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      measure();
    };
    const onLoad = () => measure();

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("load", onLoad);
    el.addEventListener("scroll", onNativeScroll, { passive: true });
    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (Math.abs(stickyEl.offsetHeight - lastStickyHeight) > HEIGHT_NOISE) measure();
          });
    ro?.observe(stickyEl);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("load", onLoad);
      el.removeEventListener("scroll", onNativeScroll);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      outerEl.style.height = "";
      railEl.style.transform = "";
    };
  }, [publish]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    if (pinnedRef.current) {
      const g = geo.current;
      const travel = g.steps * g.stepPx;
      const k = (travel > 0 ? clamp((window.scrollY + g.stickyTop - g.outerTop) / travel, 0, 1) : 0) * g.steps;
      const j = clamp(Math.round(k) + dir, 0, g.steps);
      window.scrollTo({ top: g.outerTop - g.stickyTop + j * g.stepPx + (j === 0 ? 0 : 1), behavior: "smooth" });
      return;
    }
    const first = rail.current?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const gap = Number.parseFloat(getComputedStyle(rail.current as HTMLElement).columnGap) || 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (first.offsetWidth + gap), behavior: reduce ? "auto" : "smooth" });
  };

  // Mouse dragging only applies to the plain row; the pinned gallery is driven by page scroll.
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinnedRef.current || e.pointerType !== "mouse" || e.button !== 0 || !track.current) return;
    drag.current = { active: true, moved: false, startX: e.clientX, startLeft: track.current.scrollLeft };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active || !track.current) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) track.current.scrollLeft = d.startLeft - dx;
  };
  const endDrag = () => {
    if (!drag.current.active) return;
    drag.current.active = false;
    setDragging(false);
  };
  // A drag that ends over a card would otherwise follow its link.
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };
  // Tabbing to an off-screen card makes the browser scroll the clipped track; the pinned rail moves by transform
  // instead, so put the track back rather than let the two fight.
  const onFocusCapture = () => {
    if (pinnedRef.current && track.current) track.current.scrollLeft = 0;
  };

  return (
    <div className={`qp-gallery${pinned ? " qp-gallery--pinned" : ""}${cssDriven ? " qp-gallery--css" : ""}`} role="region" aria-label={label}>
      <div ref={outer} className="qp-hscroll">
        <div ref={sticky} className="qp-hscroll-sticky">
          <div
            ref={track}
            className={`qp-gallery-track${dragging ? " is-dragging" : ""}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onPointerCancel={endDrag}
            onClickCapture={onClickCapture}
            onFocusCapture={onFocusCapture}
            onDragStart={(e) => e.preventDefault()}
          >
            <div ref={rail} className="qp-gallery-rail">
              {children}
            </div>
          </div>

          {nav.scrollable && (
            <div className="qp-gallery-controls">
              <span className="qp-gallery-count">
                {pad(nav.index)} <i>/</i> {pad(nav.total)}
              </span>
              <span className="qp-gallery-progress" aria-hidden="true">
                <span ref={bar} />
              </span>
              <span className="qp-gallery-arrows">
                <button type="button" aria-label="Previous projects" onClick={() => step(-1)} disabled={nav.atStart}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                <button type="button" aria-label="Next projects" onClick={() => step(1)} disabled={nav.atEnd}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
