/** "25.0657° N · 55.1713° E" from decimal degrees, or null when either value isn't a usable coordinate. */
export function formatCoords(lat: unknown, lng: unknown): string | null {
  const la = Number(lat);
  const lo = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  if (la === 0 && lo === 0) return null;
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return `${Math.abs(la).toFixed(4)}° ${la >= 0 ? "N" : "S"} · ${Math.abs(lo).toFixed(4)}° ${lo >= 0 ? "E" : "W"}`;
}
