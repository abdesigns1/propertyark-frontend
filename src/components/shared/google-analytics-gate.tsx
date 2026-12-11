"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { usePathname } from "next/navigation";

export function GoogleAnalyticsGate({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  if (pathname === "/auth/callback") return null;
  return <GoogleAnalytics gaId={gaId} />;
}
