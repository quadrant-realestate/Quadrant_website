"use client";

import { useEffect, useMemo, useState } from "react";
import "./community-map.css";

export type MapCommunity = { name: string; slug: string; image: string | null; lat: number; lng: number };

/**
 * Approximate Dubai shoreline, south-west to north-east, as [lat, lng]. It is a stylised outline to give the
 * chart a sea and a land side, not survey data.
 */
const COAST: [number, number][] = [
  [24.88, 54.9],
  [24.98, 55.02],
  [25.03, 55.08],
  [25.08, 55.12],
  [25.13, 55.17],
  [25.18, 55.22],
  [25.23, 55.26],
  [25.27, 55.29],
  [25.3, 55.32],
  [25.34, 55.37],
  [25.42, 55.44],
];

/** Chart size in SVG units: wide on desktop, a taller portrait chart on phones so the pins stay a usable size. */
const LAYOUT = {
  wide: { W: 1000, PAD: 70, MIN_H: 460, MAX_H: 620 },
  compact: { W: 520, PAD: 44, MIN_H: 440, MAX_H: 660 },
};

/** A community this many degrees (about 40 km) from the middle of the group is drawn at the chart's edge. */
const FAR_DEG = 0.4;

const fmt = (lat: number, lng: number) =>
  `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? "E" : "W"}`;

/** Equirectangular chart of the communities: latitude/longitude gridlines, the shoreline and numbered pins. */
export function CommunityMap({ communities }: { communities: MapCommunity[] }) {
  const [active, setActive] = useState(0);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { W, PAD, MIN_H, MAX_H } = compact ? LAYOUT.compact : LAYOUT.wide;

  const chart = useMemo(() => {
    // Frame the main cluster, so one far-off community (Abu Dhabi, say) doesn't squeeze the rest into a corner.
    // Far ones are pinned to the edge of the chart instead, with their distance and direction.
    const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
    const medLat = median(communities.map((c) => c.lat));
    const medLng = median(communities.map((c) => c.lng));
    const near = communities.filter((c) => Math.abs(c.lat - medLat) <= FAR_DEG && Math.abs(c.lng - medLng) <= FAR_DEG);
    const framed = near.length >= 2 ? near : communities;
    const pl = framed.map((c) => c.lat);
    const pg = framed.map((c) => c.lng);
    const latMin = Math.min(...pl) - 0.05;
    const latMax = Math.max(...pl) + 0.05;
    const lngMin = Math.min(...pg) - 0.06;
    const lngMax = Math.max(...pg) + 0.06;
    const cos = Math.cos((((latMin + latMax) / 2) * Math.PI) / 180);
    const dx = (lngMax - lngMin) * cos;
    const dy = latMax - latMin;
    let scale = (W - PAD * 2) / dx;
    let H = dy * scale + PAD * 2;
    if (H > MAX_H) {
      scale = (MAX_H - PAD * 2) / dy;
      H = MAX_H;
    }
    H = Math.max(H, MIN_H);
    const offX = (W - dx * scale) / 2;
    const offY = (H - dy * scale) / 2;
    const x = (lng: number) => offX + (lng - lngMin) * cos * scale;
    const y = (lat: number) => offY + (latMax - lat) * scale;

    const coastXY = COAST.map(([la, lo]) => [x(lo), y(la)] as const);
    const coast = coastXY.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`);
    // Sea = everything on the north-west side of the shoreline. Extend both ends well past the frame, then
    // close the shape over the top-left, so the clip never shows a gap.
    const [ax, ay] = coastXY[0];
    const [bx, by] = coastXY[coastXY.length - 1];
    const [a2x, a2y] = coastXY[1];
    const [b2x, b2y] = coastXY[coastXY.length - 2];
    const far = (px: number, py: number, qx: number, qy: number) => `${(px + (px - qx) * 40).toFixed(1)},${(py + (py - qy) * 40).toFixed(1)}`;
    const sea = `${far(ax, ay, a2x, a2y)} ${coast.join(" ")} ${far(bx, by, b2x, b2y)} ${W * 3},${-W * 2} ${-W * 2},${-W * 2}`;

    // Gridlines every 0.1 degrees across the framed area.
    const step = 0.1;
    const gridLats: number[] = [];
    const gridLngs: number[] = [];
    for (let v = Math.ceil(latMin / step) * step; v <= latMax; v += step) gridLats.push(Number(v.toFixed(2)));
    for (let v = Math.ceil(lngMin / step) * step; v <= lngMax; v += step) gridLngs.push(Number(v.toFixed(2)));

    // Pin positions. A community outside the frame is held at the edge and labelled with how far away it is.
    const M = compact ? 34 : 40;
    const pins = communities.map((c) => {
      const px = x(c.lng);
      const py = y(c.lat);
      const cx = Math.min(W - M, Math.max(M, px));
      const cy = Math.min(H - M, Math.max(M, py));
      const edge = Math.abs(cx - px) > 1 || Math.abs(cy - py) > 1;
      let suffix = "";
      if (edge) {
        const dLat = ((c.lat - medLat) * Math.PI) / 180;
        const dLng = ((c.lng - medLng) * Math.PI) / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos((medLat * Math.PI) / 180) * Math.cos((c.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
        const km = Math.round(2 * 6371 * Math.asin(Math.sqrt(a)));
        const bearing = ((Math.atan2(c.lng - medLng, c.lat - medLat) * 180) / Math.PI + 360) % 360;
        const dir = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(bearing / 45) % 8];
        suffix = ` · ${km} km ${dir}`;
      }
      return { cx, cy, edge, suffix };
    });

    return { H, x, y, pins, coast: coast.join(" "), sea, gridLats, gridLngs };
  }, [communities, compact, W, PAD, MIN_H, MAX_H]);

  const current = communities[active] ?? communities[0];
  if (!current) return null;

  return (
    <div className={`qp-cmap${compact ? " qp-cmap--compact" : ""}`}>
      <div className="qp-cmap-stage">
        <svg viewBox={`0 0 ${W} ${chart.H}`} role="img" aria-label="Chart of Dubai communities by latitude and longitude">
          <defs>
            <linearGradient id="qpSea" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2={chart.H}>
              <stop offset="0" stopColor="#0d2442" />
              <stop offset="1" stopColor="#163459" />
            </linearGradient>
            <clipPath id="qpFrame">
              <rect width={W} height={chart.H} />
            </clipPath>
          </defs>
          <g clipPath="url(#qpFrame)">
            <rect width={W} height={chart.H} fill="#0b1d3a" />
            <polygon points={chart.sea} fill="url(#qpSea)" />
            <g className="qp-cmap-grid">
              {chart.gridLats.map((la) => (
                <g key={`la${la}`}>
                  <line x1="0" x2={W} y1={chart.y(la)} y2={chart.y(la)} />
                  <text x="12" y={chart.y(la) - 6}>{la.toFixed(1)}° N</text>
                </g>
              ))}
              {chart.gridLngs.map((lo) => (
                <g key={`lo${lo}`}>
                  <line y1="0" y2={chart.H} x1={chart.x(lo)} x2={chart.x(lo)} />
                  <text x={chart.x(lo) + 6} y={chart.H - 12}>{lo.toFixed(1)}° E</text>
                </g>
              ))}
            </g>
            <polyline points={chart.coast} className="qp-cmap-coast" />
            <text className="qp-cmap-sea-label" x="40" y="60">Arabian Gulf</text>

            {communities.map((c, i) => {
              const { cx, cy, edge, suffix } = chart.pins[i];
              const on = i === active;
              // Keep the label bubble inside the frame
              const flip = cx > W - (compact ? 190 : 230);
              return (
                <g
                  key={c.slug}
                  className={`qp-cmap-pin${on ? " is-active" : ""}${edge ? " is-edge" : ""}`}
                  transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={on}
                  aria-label={`${c.name}, ${fmt(c.lat, c.lng)}`}
                  // Selection changes on click or keyboard focus only. Changing it on hover made the panel swap
                  // communities while the pointer travelled across other pins towards the panel's link.
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActive(i);
                    }
                  }}
                >
                  <circle className="qp-cmap-pulse" r="14" />
                  <circle className="qp-cmap-dot" r="9" />
                  <text className="qp-cmap-num" textAnchor="middle" dy="3.5">
                    {i + 1}
                  </text>
                  <g className="qp-cmap-tag" transform={`translate(${flip ? -16 : 16} -8)`}>
                    <text textAnchor={flip ? "end" : "start"}>
                      {c.name}
                      {suffix}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <aside className="qp-cmap-panel">
        <div className="qp-cmap-card">
          <div className="qp-cmap-card-img">
            {current.image ? <img src={current.image} alt={current.name} /> : null}
          </div>
          <div className="qp-cmap-card-body">
            <div className="qp-cmap-card-coords">{fmt(current.lat, current.lng)}</div>
            <h3>{current.name}</h3>
            <a className="qp-cmap-card-link" href={`/communities/${current.slug}`}>
              Explore {current.name}
              <span aria-hidden="true"> →</span>
            </a>
          </div>
        </div>

        <ol className="qp-cmap-list">
          {communities.map((c, i) => (
            <li key={c.slug}>
              <button
                type="button"
                className={i === active ? "is-active" : ""}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
              >
                <span className="qp-cmap-list-num">{String(i + 1).padStart(2, "0")}</span>
                {c.name}
              </button>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
