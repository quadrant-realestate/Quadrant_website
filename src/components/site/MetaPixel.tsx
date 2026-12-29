"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef } from "react";

const PIXEL_ID = "3501798419997641";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/** Sends a Meta Pixel Lead event once for each successful submission of an enquiry form. */
export function useTrackLead(state: { success?: string }, formName: string) {
  const tracked = useRef<object | null>(null);

  useEffect(() => {
    if (!state.success || tracked.current === state) return;
    tracked.current = state;
    window.fbq?.("track", "Lead", { content_name: formName });
  }, [state, formName]);
}

/** Meta Pixel: the base code tracks the first PageView; client-side navigations are tracked here. */
export function MetaPixel() {
  const pathname = usePathname();
  const lastTracked = useRef(pathname);

  useEffect(() => {
    if (lastTracked.current === pathname) return;
    lastTracked.current = pathname;
    window.fbq?.("track", "PageView");
  }, [pathname]);

  return (
    <>
      {/* lazyOnload: the Pixel is about 1 MB of script and nothing on the page needs it, so it loads once the page is idle. */}
      <Script id="meta-pixel" strategy="lazyOnload">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('consent',(function(){try{return localStorage.getItem('qp-consent')==='granted'?'grant':'revoke'}catch(e){return 'revoke'}})());fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
      </Script>
      {/* No <noscript> tracking pixel: without JavaScript there is no way to ask for consent first. */}
    </>
  );
}
