"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const BEARINGS = [
  { letter: "N", angle: 0, title: "Counsel", text: "We advise, we do not sell. Honest guidance, even when it costs us the deal." },
  { letter: "E", angle: 90, title: "Craft", text: "We represent only property worthy of our name. Quality is the entry requirement." },
  { letter: "S", angle: 180, title: "Custody", text: "Your interest is held above ours — long-term, confidential, protected." },
  {
    letter: "W",
    angle: 270,
    title: "Consequence",
    text: "We pledge a portion of our profit, every year, to building permanent homes for underprivileged families around the world.",
  },
] as const;

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
/** Time each bearing stays selected on its own, until the visitor chooses one. */
const AUTO_MS = 5000;

const deg = (n: number) => `${String(n).padStart(3, "0")}°`;

/**
 * "Four bearings": the four values as the points of a compass. Choosing one swings the needle to that point.
 * It steps through them by itself until the visitor takes over (and not at all with reduced motion).
 */
export function Bearings() {
  const [active, setActive] = useState(0);
  // The needle's angle keeps adding up, so it always turns the short way round (270 to 0 is a quarter turn, not three).
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const activeRef = useRef(0);
  const touched = useRef(false);

  const select = useCallback((i: number, byUser: boolean) => {
    if (byUser) touched.current = true;
    if (i === activeRef.current) return;
    const delta = ((BEARINGS[i].angle - (rotationRef.current % 360) + 540) % 360) - 180;
    rotationRef.current += delta;
    activeRef.current = i;
    setRotation(rotationRef.current);
    setActive(i);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!touched.current) select((activeRef.current + 1) % BEARINGS.length, false);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [select]);

  const current = BEARINGS[active];

  return (
    <div className="qp-bearings">
      <div className="qp-bearings-dial" aria-hidden="true">
        <svg viewBox="0 0 600 600" fill="none" stroke="currentColor">
          <circle cx="300" cy="300" r="292" strokeWidth="1" />
          <circle cx="300" cy="300" r="236" strokeWidth="0.6" strokeDasharray="2 8" />
          <circle cx="300" cy="300" r="150" strokeWidth="0.6" />
          {TICKS.map((d) => {
            const major = d % 30 === 0;
            return (
              <line
                key={d}
                x1="300"
                y1="8"
                x2="300"
                y2={major ? 36 : 22}
                strokeWidth={major ? 1.2 : 0.7}
                transform={`rotate(${d} 300 300)`}
              />
            );
          })}
          <line x1="300" y1="96" x2="300" y2="504" strokeWidth="0.6" />
          <line x1="96" y1="300" x2="504" y2="300" strokeWidth="0.6" />
          <g fill="currentColor" stroke="none" fontSize="22" textAnchor="middle" dominantBaseline="middle" className="qp-bearings-points">
            {BEARINGS.map((b, i) => {
              const pos = { N: [300, 66], E: [534, 300], S: [300, 534], W: [66, 300] }[b.letter];
              return (
                <text key={b.letter} x={pos[0]} y={pos[1]} className={i === active ? "is-active" : ""}>
                  {b.letter}
                </text>
              );
            })}
          </g>
          <g className="qp-bearings-needle" style={{ transform: `rotate(${rotation}deg)` }}>
            <line x1="300" y1="318" x2="300" y2="92" stroke="#c8a965" strokeWidth="1.6" />
            <path d="M300 78 L309 104 L300 98 L291 104 Z" fill="#c8a965" stroke="none" />
            <line x1="300" y1="300" x2="300" y2="346" stroke="currentColor" strokeWidth="1" opacity="0.5" />
          </g>
          <circle cx="300" cy="300" r="7" fill="#0b1d3a" stroke="#c8a965" strokeWidth="1.4" />
        </svg>
        <div className="qp-bearings-readout">
          <span>{deg(current.angle)}</span> {current.letter} · {current.title}
        </div>
      </div>

      <ol className="qp-bearings-list">
        {BEARINGS.map((b, i) => (
          <li key={b.letter}>
            <button
              type="button"
              className={i === active ? "is-active" : ""}
              aria-pressed={i === active}
              onMouseEnter={() => select(i, true)}
              onFocus={() => select(i, true)}
              onClick={() => select(i, true)}
            >
              <span className="qp-bearing-letter">{b.letter}</span>
              <span className="qp-bearing-body">
                <strong>{b.title}</strong>
                <span>{b.text}</span>
              </span>
              <span className="qp-bearing-deg">{deg(b.angle)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
