import Link from "@/components/site/Link";
import { BodyClass } from "@/components/site/BodyClass";
import { Bearings } from "@/components/site/Bearings";
import { Compass } from "@/components/site/Compass";
import { ProjectGallery } from "@/components/site/ProjectGallery";
import { ProjectStatusBadge } from "@/components/site/ProjectStatusBadge";
import { formatCoords } from "@/lib/coords";
import { numberFormat } from "@/lib/format";
import { getCurrentProjects, HOME_CURRENT_PROJECTS } from "@/lib/queries/current-projects";
import {
  FALLBACK_COORDS,
  getFeaturedDevelopments,
  getPriorityCommunityRecords,
  PRIORITY_COMMUNITIES,
} from "@/lib/queries/home";
import { getFeaturedOffPlanProjects } from "@/lib/queries/offplan-projects";
import { sanityImage } from "@/lib/sanity";
import { pageMetadata } from "@/lib/seo";
import { setting } from "@/lib/settings";
import { asset } from "@/lib/url";
import { CurrentProjectsToast } from "./_home/CurrentProjectsToast";
import { FallbackImg } from "./_home/FallbackImg";
import { HeroBackground } from "./_home/HeroBackground";
import "./_home/home.css";

// Cached for a minute, then rebuilt with the latest settings and content.
export const revalidate = 60;

export async function generateMetadata() {
  return pageMetadata({
    title: `${await setting("site_name", "Quadrant Properties")} — Luxury & Off-Plan Real Estate in Dubai`,
    description:
      "Dubai's finest off-plan and luxury residences — villas, penthouses and apartments in Palm Jumeirah, Downtown and Dubai Hills. Advised, never sold.",
    path: "/",
  });
}

const STATUS_LABELS: Record<string, string> = {
  upcoming: "New Launch",
  launched: "New Launch",
  under_construction: "Under Construction",
  completed: "Handover Ready",
};

/** Carbon::parse($date)->format('Y') */
function year(value: string): string {
  const m = /^\s*(\d{4})-\d{1,2}-\d{1,2}/.exec(value);
  if (m) return m[1];
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : String(d.getFullYear());
}

/** Chapter marker above each home section: a number, a hairline and a name. */
function Chapter({ no, name, light = false }: { no: string; name: string; light?: boolean }) {
  return (
    <div className={`qp-chapter${light ? " qp-chapter--light" : ""}`}>
      <span className="qp-chapter-no">{no}</span>
      <span className="qp-chapter-line" />
      <span className="qp-chapter-name">{name}</span>
    </div>
  );
}

export default async function HomePage() {
  const [featuredDevelopments, featuredOffPlanProjects, priorityCommunityRecords, currentProjects] =
    await Promise.all([
      getFeaturedDevelopments(),
      getFeaturedOffPlanProjects(),
      getPriorityCommunityRecords(),
      getCurrentProjects(),
    ]);

  // The "Featured Off-Plan Projects" section shows projects marked Featured in Sanity first
  // (so a newly featured project like Palm Springs reaches the top automatically), then the
  // featured rows from the developments table, capped at 8 as before.
  const featuredProjects = [...featuredOffPlanProjects, ...featuredDevelopments].slice(0, 8);

  // Fewer projects get bigger cards, so the row is always full (see .qp-current-* in home.css).
  const homeProjects = currentProjects.slice(0, HOME_CURRENT_PROJECTS);
  const [currentImageWidth, currentImageHeight] =
    homeProjects.length === 1 ? [1200, 800] : homeProjects.length === 2 ? [900, 560] : [640, 340];

  // Build a lookup of slug => image from any matching DB communities.
  const communityImages = new Map(priorityCommunityRecords.map((r) => [r.slug, r]));

  // The Laravel LazyLoadImages middleware left the first 3 images of the page eager
  // (the hero fallback image counts as the first) and lazy-loaded the rest.
  let imgCount = 1;
  const lazy = () =>
    ++imgCount > 3 ? ({ loading: "lazy", decoding: "async" } as const) : ({} as Record<string, never>);

  return (
    <>
      <BodyClass name="qp-home-page" />
      {currentProjects.length > 0 && <CurrentProjectsToast count={currentProjects.length} />}
      <div className="qp-home">
        {/* SECTION 1 — HERO (no search widget — brief: headline, sub-line, two buttons only) */}
        <section className="qp-hero">
          {/* Hero backdrop: a still photograph (the old autoplaying video was 2.7 MB and heavy on phones) */}
          <HeroBackground />
          <Compass />
          <div className="qp-container qp-hero-inner">
            <div className="qp-hero-text">
              <div className="qp-coords">25.2048° N · 55.2708° E · Dubai</div>
              <h1>Know where you stand.</h1>
              <div className="qp-eyebrow-rule"></div>
              <p>Dubai&apos;s finest off-plan and luxury residences — advised, never sold.</p>
              <div className="qp-hero-btns">
                <Link href="/buy" className="qp-btn qp-btn-navy">
                  Explore Off-Plan Projects
                </Link>
                <Link href="/contact" className="qp-btn qp-btn-outline-light">
                  Speak with an Advisor
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2 — POSITIONING STATEMENT */}
        <section className="qp-section qp-fixed">
          <div className="qp-container">
            <Chapter no="01" name="The fixed point" />
            <div className="qp-fixed-grid">
              <div className="qp-fixed-def">
                <div className="qp-fixed-word">Quadrant</div>
                <div className="qp-fixed-pos">noun</div>
                <p>The instrument explorers used to find where they stood.</p>
              </div>
              <div className="qp-fixed-body">
                <p className="qp-fixed-lead">
                  A luxury real estate advisory built on two ideas: that the right home is the <em>fixed point</em> of a
                  life, and that you deserve counsel you can trust to find it.
                </p>
                <p className="qp-fixed-sub">
                  We specialise in Dubai off-plan, the landmark developments shaping the city&apos;s future, and we advise
                  rather than sell.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CURRENT PROJECTS (from Sanity; hidden until at least one is published) */}
        {homeProjects.length > 0 && (
          <section className="qp-section">
            <div className="qp-container">
              <div className="qp-listings-head">
                <h2>Current projects</h2>
                <Link href="/buy#current-projects">View all projects →</Link>
              </div>
              <p className="qp-listings-sub">What our team is working on right now.</p>

              <div className={`qp-listings-grid qp-current-${homeProjects.length}`}>
                {homeProjects.map((project) => (
                  <Link href="/buy#current-projects" className="qp-listing-card" key={project._id}>
                    <div className="qp-listing-img">
                      <ProjectStatusBadge status={project.status} />
                      <img
                        {...lazy()}
                        src={sanityImage(project.image, currentImageWidth, currentImageHeight) ?? "/public/assets/img/placeholder.jpg"}
                        alt={project.imageAlt ?? project.title}
                      />
                    </div>
                    <div className="qp-listing-body">
                      <h4>{project.title}</h4>
                      {project.community && <p className="qp-loc">{project.community}</p>}
                      {project.developer && <p className="qp-developer">{project.developer}</p>}
                      {project.priceFrom ? <p className="qp-price">From AED {numberFormat(project.priceFrom)}</p> : null}
                      {(project.bedroomRange || project.handover) && (
                        <div className="qp-stat-row">
                          {project.bedroomRange && <span>{project.bedroomRange}</span>}
                          {project.handover && <span>{project.handover}</span>}
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SECTION 3 — FEATURED OFF-PLAN PROJECTS (centrepiece, pulls from developments) */}
        <section className="qp-section qp-gallery-section">
          <div className="qp-container">
            <Chapter no="02" name="Projects" />
            <div className="qp-listings-head">
              <h2>Featured off&#8209;plan projects</h2>
              <Link href="/buy">View all projects →</Link>
            </div>
            <p className="qp-listings-sub">Hand-selected launches and landmark developments across Dubai.</p>

            {featuredProjects.length > 0 ? (
              <ProjectGallery label="Featured off-plan projects">
                {featuredProjects.map((development, i) => (
                  <Link
                    href={`/buy/${encodeURIComponent(development.slug ?? "")}`}
                    className="qp-listing-card"
                    key={`${development.slug ?? development.id}-${i}`}
                  >
                    <div className="qp-listing-img">
                      {development.status && (
                        <span className="qp-listing-badge">{STATUS_LABELS[development.status] ?? "New Launch"}</span>
                      )}
                      {development.main_image ? (
                        <FallbackImg
                          loading="eager" decoding="async"
                          src={asset(development.main_image)}
                          alt={development.title ?? ""}
                          fallbackSrc="/public/assets/img/placeholder.jpg"
                        />
                      ) : (
                        <img loading="eager" decoding="async" src="/public/assets/img/placeholder.jpg" alt={development.title ?? ""} />
                      )}
                    </div>
                    <div className="qp-listing-body">
                      <h4>{development.title}</h4>
                      {development.community_name && <p className="qp-loc">{development.community_name}</p>}
                      {development.developer_name && <p className="qp-developer">{development.developer_name}</p>}
                      {/* PHP read DECIMALs as strings, so "0.0000" was truthy: only NULL hid the price */}
                      {development.price_from !== null ? (
                        <p className="qp-price">
                          From {development.price_currency ?? "AED"} {numberFormat(development.price_from)}
                        </p>
                      ) : null}
                      <div className="qp-stat-row">
                        {development.bedroom_range && <span>{development.bedroom_range}</span>}
                        {development.handover_date && <span>{year(development.handover_date)}</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </ProjectGallery>
            ) : (
              <p style={{ textAlign: "center", color: "var(--qp-text-muted)" }}>No featured projects at the moment.</p>
            )}
          </div>
        </section>

        {/* SECTION 4 — WHY QUADRANT (The Four Bearings) */}
        <section className="qp-section qp-bearings-section">
          <div className="qp-container">
            <Chapter no="03" name="Four bearings" light />
            <h2 className="qp-bearings-title">Why Quadrant</h2>
            <p className="qp-bearings-sub">
              Every compass has four points. These are the four we steer by, and what we hold ourselves to.
            </p>
            <Bearings />
          </div>
        </section>

        {/* SECTION 5 — FEATURED COMMUNITIES (7 priority, fixed order) */}
        <section className="qp-section qp-market qp-places" style={{ background: "#fff" }}>
          <div className="qp-container">
            <Chapter no="04" name="Communities" />
            <div className="qp-listings-head">
              <h2>Where we advise</h2>
              <Link href="/communities#map">See the chart →</Link>
            </div>
            <p className="qp-listings-sub">Seven communities we know street by street, each placed by its coordinates.</p>

            <div className="qp-communities-grid">
              {PRIORITY_COMMUNITIES.map(([slug, name]) => {
                const record = communityImages.get(slug);
                const fallback = FALLBACK_COORDS[slug];
                const coords =
                  (record ? formatCoords(record.latitude, record.longitude) : null) ??
                  (fallback ? formatCoords(fallback[0], fallback[1]) : null);
                return (
                  <Link href={`/communities/${slug}`} className="qp-community-tile" key={slug}>
                    {record && record.image ? (
                      <img {...lazy()} src={asset(record.image)} alt={name} />
                    ) : (
                      <img {...lazy()} src="/public/assets/img/placeholder.jpg" alt={name} />
                    )}
                    <span>
                      {name}
                      {coords && <small>{coords}</small>}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 6 — SERVICES SNAPSHOT (titles only — full detail on Services page) */}
        <section className="qp-section qp-method">
          <div className="qp-container">
            <Chapter no="05" name="Method" />
            <div className="qp-listings-head">
              <h2>How we work</h2>
              <Link href="/services">All services →</Link>
            </div>
            <p className="qp-listings-sub">One standard of care, across everything we do: advice first, always.</p>

            <ol className="qp-method-list">
              {[
                [
                  "Off-Plan Advisory",
                  "Independent guidance on Dubai's off-plan market, from launch access and developer assessment to payment plans and handover timelines.",
                ],
                [
                  "Luxury Acquisition",
                  "Sourcing and securing high-end residences with discretion. We represent your interest through negotiation, due diligence and closing.",
                ],
                [
                  "Investment Guidance",
                  "Data-led advice for buyers thinking in years, not months. We assess fundamentals, location and timing so your capital is placed with clarity.",
                ],
                [
                  "Portfolio Stewardship",
                  "Our relationship continues after the keys change hands: ongoing advice on holding, leasing and growing a property portfolio over time.",
                ],
              ].map(([title, text], i) => (
                <li key={title}>
                  <Link href="/services" className="qp-method-row">
                    <span className="qp-method-no">{String(i + 1).padStart(2, "0")}</span>
                    <span className="qp-method-title">{title}</span>
                    <span className="qp-method-text">{text}</span>
                    <span className="qp-method-arrow" aria-hidden="true">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SECTION 8 — OUR STORY TEASER */}
        <section className="qp-story">
          <Compass />
          <div className="qp-container qp-story-inner">
            <div className="qp-coords">25.2048° N · 55.2708° E</div>
            <p className="qp-story-quote">
              A quadrant is the instrument explorers used to find where they stood. We help you do the same.
            </p>
            <Link href="/about" className="qp-story-link">
              Our story →
            </Link>
          </div>
        </section>

        {/* Sections 9 (Insights), Market Intelligence, Developer Partners and Founder were commented out in the Blade view. */}

        {/* SECTION 10 — ENQUIRY / LEAD BAND (before footer) */}
        <section className="qp-begin">
          <div className="qp-container">
            <Chapter no="06" name="Begin" />
            <h2 className="qp-begin-title">
              Considering a move,
              <br />
              or an investment?
            </h2>
            <p className="qp-begin-sub">Begin with a conversation, not a pitch.</p>
            <div className="qp-begin-actions">
              <Link href="/contact" className="qp-btn qp-btn-navy">
                Speak with an Advisor
              </Link>
              <Link href="/buy" className="qp-btn qp-btn-outline-navy">
                Explore projects
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
