import type { Metadata, Viewport } from "next";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { JsonLd } from "@/components/site/JsonLd";
import { ConsentBanner } from "@/components/site/ConsentBanner";
import { Cursor } from "@/components/site/Cursor";
import { MetaPixel } from "@/components/site/MetaPixel";
import { Reveal } from "@/components/site/Reveal";
import { getSettings, pick } from "@/lib/settings";
import { asset, siteUrl } from "@/lib/url";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  // Navy square with a white Q, so it shows on both light and dark browser tabs.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Pages are cached and rebuilt at most once a minute, so edits show within about 60 seconds.
export const revalidate = 60;

const GA_ID = "G-7Q2LFB01BK";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const s = (key: string, fallback: string | null = null) => pick(settings, key, fallback);

  // Organisation schema — on every page
  const organisation = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: s("site_name", "Quadrant Properties"),
    url: siteUrl(),
    logo: siteUrl(asset(s("site_logo") ?? "")),
    telephone: s("contact_phone"),
    email: s("contact_email"),
    address: {
      "@type": "PostalAddress",
      streetAddress: s("office_address"),
      addressLocality: "Dubai",
      addressCountry: "AE",
    },
    sameAs: [s("instagram_url"), s("facebook_url"), s("linkedin_url")],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* First visit of a session, on the home page only: flags <html> before the first paint so the
            logo intro (see .qp-intro in site.css) shows without a flash of the page underneath. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(location.pathname==="/"&&!sessionStorage.getItem("qp-intro")){sessionStorage.setItem("qp-intro","1");document.documentElement.className+=" qp-intro-on"}}catch(e){}`,
          }}
        />
        {/* Google tag (gtag.js) */}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}var qpc='denied';try{if(localStorage.getItem('qp-consent')==='granted')qpc='granted'}catch(e){}gtag('consent','default',{analytics_storage:qpc,ad_storage:qpc,ad_user_data:qpc,ad_personalization:qpc});gtag('js', new Date());gtag('config', '${GA_ID}');`,
          }}
        />

        <link href="/public/assets/css/bootstrap.css" rel="stylesheet" />
        <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" rel="stylesheet" />
        <link href="/public/assets/css/owl.carousel.min.css" rel="stylesheet" />
        <link href="/public/assets/css/owl.theme.default.css" rel="stylesheet" />
        <link href="/public/assets/css/lightgallery.css" rel="stylesheet" />
        <link href="/public/assets/css/common1931.css?v=1" rel="stylesheet" />
        <link href="/public/assets/css/responsivec8ac.css?ver2.1" rel="stylesheet" />

        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />

        <JsonLd data={organisation} />
      </head>
      <body>
        <div className="qp-intro" aria-hidden="true">
          <div className="qp-intro-mark">
            Quadrant<span>.</span>
          </div>
          <div className="qp-intro-line" />
          <div className="qp-intro-coords">25.2048° N · 55.2708° E</div>
        </div>
        <Header siteName={s("site_name", "Quadrant Properties")} />
        {children}
        <Footer settings={settings} />
        <MetaPixel />
        <Reveal />
        <Cursor />
        <ConsentBanner />
      </body>
    </html>
  );
}
