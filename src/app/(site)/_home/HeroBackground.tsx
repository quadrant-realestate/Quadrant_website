"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Home hero backdrop: a still photo that loads first, then the background video plays over it.
 *
 * The video is only requested once the page has finished loading (and never on Data Saver or reduced motion),
 * so it can't slow the first paint. It fades in when it is actually playing; if it can't play, the photo stays.
 */
export function HeroBackground() {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => setSrc("/public/assets/video/home-video-web.mp4");
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!src || !video) return;
    video.muted = true;
    video.play().catch(() => undefined);
  }, [src]);

  const fill = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } as const;

  return (
    <>
      <img
        className="qp-hero-bg"
        src="/public/assets/images/quadrant-hero-dubai.jpg"
        alt="Dubai skyline at night"
        width={2000}
        height={1334}
        fetchPriority="high"
        decoding="async"
        style={{ ...fill, zIndex: 0 }}
      />
      {src && (
        <video
          ref={ref}
          className="qp-hero-video"
          src={src}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          style={{ ...fill, zIndex: 0, opacity: playing ? 1 : 0, transition: "opacity 1s ease" }}
        />
      )}
    </>
  );
}
