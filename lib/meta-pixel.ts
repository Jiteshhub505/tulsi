/**
 * Centralized Meta (Facebook) Pixel + CAPI Deduplicated Tracking Utility
 * TulsiVeda E-Commerce & Healthcare Platform
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "1682678210318334";

// In-memory cache for rapid duplicate prevention
const metaEventTimestampCache: Record<string, number> = {};
const META_DEDUPE_WINDOW_MS = 250;

function generateEventId(eventName: string): string {
  return `tv_${eventName.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function sendToMetaCapi(
  eventName: string,
  eventId: string,
  params?: Record<string, unknown>
) {
  try {
    if (typeof window === "undefined") return;
    const payload = JSON.stringify({
      eventName,
      eventId,
      eventSourceUrl: window.location.href,
      customData: params || {},
      userData: {
        fbp: getCookie("_fbp"),
        fbc: getCookie("_fbc"),
      },
    });

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/meta/capi", blob);
    } else {
      fetch("/api/meta/capi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Non-blocking telemetry
  }
}

/**
 * Safely call window.fbq with eventID and mirror to Meta CAPI for deduplication
 */
export const trackMetaEvent = (
  eventName: string,
  params?: Record<string, unknown>,
  options: { dedupe?: boolean; eventId?: string; sendCapi?: boolean } = {
    dedupe: true,
    sendCapi: true,
  }
) => {
  try {
    if (typeof window === "undefined") {
      return;
    }

    if (options.dedupe !== false) {
      const dedupeKey = `${eventName}_${JSON.stringify(params || {})}`;
      const now = Date.now();
      const lastTime = metaEventTimestampCache[dedupeKey] || 0;
      if (now - lastTime < META_DEDUPE_WINDOW_MS) {
        return;
      }
      metaEventTimestampCache[dedupeKey] = now;
    }

    const eventId = options.eventId || generateEventId(eventName);

    if (typeof window.fbq === "function") {
      if (params && Object.keys(params).length > 0) {
        window.fbq("track", eventName, params, { eventID: eventId });
      } else {
        window.fbq("track", eventName, {}, { eventID: eventId });
      }
    }

    if (options.sendCapi !== false && eventName !== "PageView") {
      sendToMetaCapi(eventName, eventId, params);
    }
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[Meta Pixel "${eventName}" Error]:`, error);
    }
  }
};

/**
 * 1. PageView — Fired on SPA route transitions
 * (Initial page load is tracked by the base Pixel snippet in layout.tsx)
 */
export const trackMetaPageView = () => {
  trackMetaEvent("PageView", undefined, { dedupe: true, sendCapi: false });
};

/**
 * 2. ViewContent — Fired when viewing a product detail page
 * Required params: content_ids, content_type, value, currency
 */
export const trackMetaViewContent = ({
  content_ids,
  content_name,
  value,
  currency = "INR",
}: {
  content_ids: string[];
  content_name?: string;
  value: number;
  currency?: string;
}) => {
  if (!content_ids || content_ids.length === 0) return;
  const numericValue = Number(value) || 0;
  trackMetaEvent("ViewContent", {
    content_ids,
    content_type: "product",
    content_name: content_name || "Ayurvedic Formulation",
    value: numericValue,
    currency,
    contents: content_ids.map((id) => ({
      id,
      quantity: 1,
      item_price: numericValue,
    })),
  });
};

/**
 * 3. Search — Fired when user searches products or reviews
 */
export const trackMetaSearch = ({
  search_string,
  content_category,
}: {
  search_string: string;
  content_category?: string;
}) => {
  if (!search_string || !search_string.trim()) return;
  trackMetaEvent(
    "Search",
    {
      search_string: search_string.trim(),
      ...(content_category ? { content_category } : {}),
    },
    { dedupe: true, sendCapi: false }
  );
};

/**
 * 4. AddToCart — Fired when user adds a product to cart
 * Required params: content_ids, value, currency
 */
export const trackMetaAddToCart = ({
  content_ids,
  content_name,
  value,
  currency = "INR",
  num_items = 1,
}: {
  content_ids: string[];
  content_name?: string;
  value: number;
  currency?: string;
  num_items?: number;
}) => {
  if (!content_ids || content_ids.length === 0) return;
  const qty = Math.max(1, Number(num_items) || 1);
  const numericValue = Number(value) || 0;
  trackMetaEvent("AddToCart", {
    content_ids,
    content_type: "product",
    content_name: content_name || "Ayurvedic Formulation",
    value: numericValue,
    currency,
    num_items: qty,
    contents: content_ids.map((id) => ({
      id,
      quantity: qty,
      item_price: qty > 0 ? Math.round(numericValue / qty) : numericValue,
    })),
  });
};

/**
 * 5. InitiateCheckout — Fired when user starts checkout
 * Required params: value, currency, num_items, content_ids
 */
export const trackMetaInitiateCheckout = ({
  value,
  currency = "INR",
  num_items,
  content_ids,
}: {
  value: number;
  currency?: string;
  num_items: number;
  content_ids?: string[];
}) => {
  trackMetaEvent("InitiateCheckout", {
    value: Number(value) || 0,
    currency,
    num_items: Math.max(1, Number(num_items) || 1),
    ...(content_ids && content_ids.length > 0
      ? {
          content_ids,
          content_type: "product",
          contents: content_ids.map((id) => ({ id, quantity: 1 })),
        }
      : {}),
  });
};

/**
 * 6. AddPaymentInfo — Fired when user selects/submits payment method
 */
export const trackMetaAddPaymentInfo = ({
  value,
  currency = "INR",
  content_ids,
}: {
  value: number;
  currency?: string;
  content_ids?: string[];
}) => {
  trackMetaEvent("AddPaymentInfo", {
    value: Number(value) || 0,
    currency,
    ...(content_ids && content_ids.length > 0
      ? { content_ids, content_type: "product" }
      : {}),
  });
};

/**
 * 7. Purchase — Fired upon successful order placement (COD or Razorpay)
 * Uses deterministic eventID (`purchase_${order_id}`) for browser + server CAPI deduplication
 */
export const trackMetaPurchase = ({
  value,
  currency = "INR",
  content_ids,
  order_id,
  num_items,
}: {
  value: number;
  currency?: string;
  content_ids: string[];
  order_id: string;
  num_items?: number;
}) => {
  const safeOrderId = String(order_id);
  trackMetaEvent(
    "Purchase",
    {
      value: Number(value) || 0,
      currency,
      content_ids,
      content_type: "product",
      order_id: safeOrderId,
      contents: content_ids.map((id) => ({ id, quantity: 1 })),
      ...(num_items !== undefined
        ? { num_items: Math.max(1, Number(num_items) || 1) }
        : {}),
    },
    {
      dedupe: true,
      eventId: `purchase_${safeOrderId}`,
      sendCapi: true,
    }
  );
};
