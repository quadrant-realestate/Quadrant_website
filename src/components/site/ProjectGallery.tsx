"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Pixels the pointer must travel before a press counts as a drag (and the click is swallowed). */
const DRAG_THRESHOLD = 6;
/** Vertical scroll (px) it takes to move the pinned gallery on by one card. */
const STEP_MIN = 240;
const STEP_VIEWPORT_FACTOR = 0.55;
/** Gap (px) below which a final, near-zero step is folded into the one before it. */
const TINY_STEP = 40;
/** Share of the remaining distance the gallery covers each frame (higher = snappier). */
const EASE = 0.14;

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Pulls a 0..1 value toward its ends, so the gallery rests on each card and glides between them. */
const dwell = (t: number) => smooth(smooth(t));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const pad = (n: number) => String(n).padStart(2, "0");

type Ui = { progress: number; index: number; total: number; scrollable: boolean; atStart: boolean; atEnd: boolean };
const INITIAL_UI: Ui = { progress: 0, index: 1, total: 1, scrollable: false, atStart: true, atEnd: false };

/**
 * Sideways project gallery. The cards are plain children (server-rendered links).
 *
 * Normally it is "pinned": the section stays on screen while the page scrolls, and each step of vertical
 * scrolling slides the track on to the next card. People who ask for reduced motion, and screens where
 * everything already fits, get a plain horizontally scrolling row instead (mouse drag, swipe, arrows).
 */
export function ProjectGallery({ children, label }: { children: React.ReactNode; label: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const sticky = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startLeft: 0 });
  const geo = useRef({ positions: [0], cardAt: [1], steps: 0, stepPx: STEP_MIN, outerTop: 0, stickyTop: 0 });
  const pinnedRef = useRef(false);
  const [pinned, setPinned] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [ui, setUi] = useState<Ui>(INITIAL_UI);

  /** Native mode: read position straight from the row's own scrolling. */
  const readNative = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const cards = Array.from(el.children) as HTMLElement[];
    let nearest = 0;
    let best = Infinity;
    cards.forEach((card, i) => {
      const d = Math.abs(card.offsetLeft - el.offsetLeft - el.scrollLeft);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    setUi({
      progress: max > 0 ? clamp(el.scrollLeft / max, 0, 1) : 0,
      index: nearest + 1,
      total: cards.length,
      scrollable: max > 4,
      atStart: el.scrollLeft < 4,
      atEnd: max - el.scrollLeft < 4,
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    const outerEl = outer.current;
    const stickyEl = sticky.current;
    if (!el || !outerEl || !stickyEl) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let current = 0;
    let target = 0;

    /** Work out the card positions and how tall the section must be to scroll through them. */
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      const cards = Array.from(el.children) as HTMLElement[];
      const first = cards[0];
      if (reduce || !first || max <= 4) {
        pinnedRef.current = false;
        setPinned(false);
        outerEl.style.height = "";
        readNative();
        return;
      }
      const offsets = cards.map((c) => c.offsetLeft - first.offsetLeft);
      const positions = offsets.filter((o) => o < max - TINY_STEP);
      positions.push(max);
      const cardAt = positions.map((p) => Math.max(1, offsets.findIndex((o) => o >= p - 4) + 1 || cards.length));
      const steps = positions.length - 1;
      const stepPx = Math.max(STEP_MIN, window.innerHeight * STEP_VIEWPORT_FACTOR);

      pinnedRef.current = true;
      setPinned(true);
      outerEl.style.height = `${stickyEl.offsetHeight + steps * stepPx}px`;
      geo.current = {
        positions,
        cardAt,
        steps,
        stepPx,
        outerTop: outerEl.getBoundingClientRect().top + window.scrollY,
        stickyTop: Number.parseFloat(getComputedStyle(stickyEl).top) || 0,
      };
      update();
    };

    /** Pinned mode: turn the page's scroll position into where the track should be. */
    const progress = () => {
      const g = geo.current;
      const travel = g.steps * g.stepPx;
      return travel > 0 ? clamp((window.scrollY + g.stickyTop - g.outerTop) / travel, 0, 1) : 0;
    };

    const update = () => {
      if (!pinnedRef.current) return;
      const g = geo.current;
      const p = progress();
      const k = p * g.steps;
      const i = Math.min(g.steps - 1, Math.floor(k));
      target = g.positions[i] + (g.positions[i + 1] - g.positions[i]) * dwell(k - i);
      const nearest = Math.round(k);
      setUi({
        progress: p,
        index: g.cardAt[nearest] ?? 1,
        total: el.children.length,
        scrollable: true,
        atStart: p < 0.001,
        atEnd: p > 0.999,
      });
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const tick = () => {
      current += (target - current) * EASE;
      if (Math.abs(target - current) < 0.4) current = target;
      el.scrollLeft = current;
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };

    const onScroll = () => (pinnedRef.current ? update() : undefined);
    const onNativeScroll = () => (pinnedRef.current ? undefined : readNative());

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    el.addEventListener("scroll", onNativeScroll, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(stickyEl);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      window.removeEventListener("load", measure);
      el.removeEventListener("scroll", onNativeScroll);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      outerEl.style.height = "";
    };
  }, [readNative]);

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
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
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

  return (
    <div className={`qp-gallery${pinned ? " qp-gallery--pinned" : ""}`} role="region" aria-label={label}>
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
            onDragStart={(e) => e.preventDefault()}
          >
            {children}
          </div>

          {ui.scrollable && (
            <div className="qp-gallery-controls">
              <span className="qp-gallery-count">
                {pad(ui.index)} <i>/</i> {pad(ui.total)}
              </span>
              <span className="qp-gallery-progress" aria-hidden="true">
                <span style={{ transform: `scaleX(${ui.progress})` }} />
              </span>
              <span className="qp-gallery-arrows">
                <button type="button" aria-label="Previous projects" onClick={() => step(-1)} disabled={ui.atStart}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                <button type="button" aria-label="Next projects" onClick={() => step(1)} disabled={ui.atEnd}>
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
