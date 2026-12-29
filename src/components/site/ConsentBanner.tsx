"use client";

import { useEffect, useState } from "react";

/** localStorage key holding the visitor's choice: "granted" or "denied". Read by the tracking snippets in the layout and MetaPixel. */
const KEY = "qp-consent";
/** Fired by the footer's "Cookie settings" link to bring the banner back. */
const OPEN_EVENT = "qp-consent-open";

type Choice = "granted" | "denied";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/** Tells Google Analytics and the Meta Pixel what the visitor chose. Both start out denied until this says otherwise. */
function applyConsent(choice: Choice) {
  window.gtag?.("consent", "update", {
    analytics_storage: choice,
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
  });
  window.fbq?.("consent", choice === "granted" ? "grant" : "revoke");
}

/** Cookie notice with equal Accept and Decline buttons. Nothing is tracked until the visitor accepts. */
export function ConsentBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      /* private mode: treat as no choice yet */
    }
    if (saved === "granted" || saved === "denied") {
      applyConsent(saved);
    } else {
      setOpen(true);
    }
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  const choose = (choice: Choice) => {
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      /* the choice still applies for this visit */
    }
    applyConsent(choice);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div className="qp-consent" role="dialog" aria-label="Cookie preferences">
      <p>
        We use cookies to see how the site is used and to measure our advertising. Choose what you are comfortable
        with. The site works the same either way. <a href="/cookie-policy">Cookie policy</a>
      </p>
      <div className="qp-consent-actions">
        <button type="button" onClick={() => choose("denied")}>
          Decline
        </button>
        <button type="button" onClick={() => choose("granted")}>
          Accept
        </button>
      </div>
    </div>
  );
}

/** Footer link that reopens the cookie notice. */
export function CookieSettingsLink({ style }: { style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      className="qp-cookie-settings"
      style={style}
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
    >
      Cookie settings
    </button>
  );
}
