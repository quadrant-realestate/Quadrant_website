"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Blocks that ease up into view as they scroll on screen (see the motion block in site.css). */
const TARGETS = [
  ".qp-heading",
  ".qp-listings-head",
  ".qp-listings-grid .qp-listing-card", // the home gallery's cards are animated by the gallery itself
  ".qp-chapter",
  ".qp-fixed-def",
  ".qp-fixed-body",
  ".qp-bearings-dial",
  ".qp-bearings-list li",
  ".qp-method-list li",
  ".qp-begin-title",
  ".qp-collection-card",
  ".qp-why > div",
  ".qp-market-stat",
  ".qp-community-tile",
  ".qp-service-card",
  ".qp-offmarket-inner",
  ".qp-project-card",
  ".qp-blog-card",
  ".qp-region-card",
  ".qp-sell-why-card",
  ".qp-step-card",
  ".qp-service-block",
  ".qp-pd-section",
  ".qp-founder-card",
  ".qp-giving-section",
  ".qp-related-card",
  ".card-box",
].join(",");

/** Staggers siblings by 90ms each, capped so a long grid never feels slow. */
const STEP_MS = 90;
const MAX_STEPS = 5;
/** Once the entrance has played the class is removed, so hover effects on the element work again. */
const CLEANUP_MS = 1300;

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const timers: number[] = [];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          el.classList.add("qp-in");
          timers.push(
            window.setTimeout(() => {
              el.classList.remove("qp-reveal", "qp-in");
              el.style.removeProperty("--qp-delay");
            }, CLEANUP_MS + Number.parseInt(el.style.getPropertyValue("--qp-delay") || "0", 10)),
          );
        }
      },
      // threshold 0 (not a ratio): a block taller than the screen could never be, say, 12% visible and would stay hidden.
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );

    const seen = new Map<Element, number>();
    document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
      const parent = el.parentElement;
      if (!parent) return;
      const index = seen.get(parent) ?? 0;
      seen.set(parent, index + 1);
      el.style.setProperty("--qp-delay", `${Math.min(index, MAX_STEPS) * STEP_MS}ms`);
      el.classList.add("qp-reveal");
      io.observe(el);
    });

    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      document.querySelectorAll(".qp-reveal").forEach((el) => el.classList.remove("qp-reveal", "qp-in"));
    };
  }, [pathname]);

  return null;
}
