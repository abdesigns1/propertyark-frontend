"use client";

import { useLayoutEffect, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[][];
  gtag?: (...args: unknown[]) => void;
};

export function GoogleAnalyticsGate({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const role = useAuthStore((state) => state.role);
  const initialized = useRef(false);
  const isInternal =
    pathname === "/auth/callback" ||
    /^\/(admin|staff)(\/|$)/.test(pathname) ||
    role === "admin" ||
    role === "staff";

  useLayoutEffect(() => {
    const analyticsWindow = window as AnalyticsWindow;
    // The script remains loaded after navigation from a public page.
    (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] =
      isInternal;
    if (isInternal) return;

    analyticsWindow.dataLayer ??= [];
    analyticsWindow.gtag ??= (...args) => {
      analyticsWindow.dataLayer?.push(args);
    };
    if (!initialized.current) {
      analyticsWindow.gtag("js", new Date());
      analyticsWindow.gtag("config", gaId, { send_page_view: false });
      initialized.current = true;
    }
    analyticsWindow.gtag("event", "page_view", {
      page_location: `${window.location.origin}${pathname}`,
      send_to: gaId,
    });
  }, [gaId, isInternal, pathname]);

  if (isInternal) return null;
  return (
    <Script
      id="propertyark-ga"
      src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
      strategy="afterInteractive"
    />
  );
}
