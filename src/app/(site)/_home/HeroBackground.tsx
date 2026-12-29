/**
 * Home hero backdrop: a still photograph.
 *
 * It used to be an autoplaying looping video. That meant a 2.7 MB download and constant video decoding on every
 * visit, which made the page heavy and slow on phones. A single image loads first, costs no battery, and still
 * gets a slow settle-in zoom from the hero styles (see body .qp-hero img.qp-hero-bg in site.css).
 */
export function HeroBackground() {
  return (
    <img
      className="qp-hero-bg"
      src="/public/assets/images/quadrant-hero-dubai.jpg"
      alt="Dubai skyline at night"
      width={2000}
      height={1334}
      fetchPriority="high"
      decoding="async"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 0 }}
    />
  );
}
