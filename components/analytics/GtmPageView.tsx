"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, Suspense } from "react";
import { trackPageView } from "@/lib/gtm";
import { trackMetaPageView } from "@/lib/meta-pixel";

function GtmPageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedUrl = useRef<string | null>(null);
  const isFirstMetaLoad = useRef<boolean>(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const search = searchParams?.toString();
      const fullPath = search ? `${pathname}?${search}` : pathname;
      const fullUrl = `${window.location.origin}${fullPath}`;

      // Prevent duplicate page_view events on the exact same URL
      if (lastTrackedUrl.current === fullUrl) return;
      lastTrackedUrl.current = fullUrl;

      trackPageView(fullUrl, fullPath, document.title);

      // Meta Pixel base script in layout.tsx already tracks the initial PageView
      if (isFirstMetaLoad.current) {
        isFirstMetaLoad.current = false;
      } else {
        trackMetaPageView();
      }
    }
  }, [pathname, searchParams]);

  return null;
}

export default function GtmPageView() {
  return (
    <Suspense fallback={null}>
      <GtmPageViewTracker />
    </Suspense>
  );
}
