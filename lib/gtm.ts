/**
 * Centralized Google Tag Manager (GTM) and Google Analytics 4 (GA4) Tracking Utility
 * TulsiVeda E-Commerce & Healthcare Platform
 */

import {
  trackMetaViewContent,
  trackMetaSearch,
  trackMetaAddToCart,
  trackMetaInitiateCheckout,
  trackMetaAddPaymentInfo,
  trackMetaPurchase,
} from "./meta-pixel";

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
    [key: string]: unknown;
  }
}

export const GTM_CONTAINER_ID =
  process.env.NEXT_PUBLIC_GTM_ID || "GTM-NQZLPW3D";

// In-memory cache for event deduplication
const eventTimestampCache: Record<string, number> = {};
const DEDUPE_WINDOW_MS = 250; // Ignore identical rapid events within 250ms

/**
 * Safely initialize dataLayer and return current window.dataLayer array
 */
const getSafeDataLayer = (): Record<string, unknown>[] | null => {
  if (typeof window === "undefined") return null;
  window.dataLayer = window.dataLayer || [];
  return window.dataLayer;
};

/**
 * Helper to safely push any raw payload to window.dataLayer
 */
export const pushToDataLayer = (payload: Record<string, unknown>) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl) return;
    dl.push(payload);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM pushToDataLayer Error]:", error);
    }
  }
};

/**
 * Generic, reusable trackEvent function.
 * Automatically injects standard contextual properties:
 * - page_location
 * - page_path
 * - page_title
 * - timestamp
 * Supports custom parameters and prevents errors from breaking application logic.
 */
export const trackEvent = (
  eventName: string,
  params: Record<string, unknown> = {},
  options: { dedupe?: boolean } = { dedupe: true }
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl) return;

    // Deduplication check
    if (options.dedupe) {
      const dedupeKey = `${eventName}_${JSON.stringify(params)}`;
      const now = Date.now();
      const lastTime = eventTimestampCache[dedupeKey] || 0;
      if (now - lastTime < DEDUPE_WINDOW_MS) {
        return; // Suppress duplicate firing
      }
      eventTimestampCache[dedupeKey] = now;
    }

    const payload: Record<string, unknown> = {
      event: eventName,
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      page_title: typeof document !== "undefined" ? document.title : "",
      timestamp: new Date().toISOString(),
      ...params,
    };

    dl.push(payload);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[GTM trackEvent "${eventName}" Error]:`, error);
    }
  }
};

/* ==============================================================================
   1. PAGE VIEWS & NAVIGATION
   ============================================================================== */

/**
 * Track Page View for SPA route changes.
 */
export const trackPageView = (
  pageLocation?: string,
  pagePath?: string,
  pageTitle?: string
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl) return;

    const loc =
      pageLocation || (typeof window !== "undefined" ? window.location.href : "");
    const path =
      pagePath || (typeof window !== "undefined" ? window.location.pathname : "");
    const title =
      pageTitle || (typeof document !== "undefined" ? document.title : "");

    dl.push({
      event: "page_view",
      page_location: loc,
      page_path: path,
      page_title: title,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackPageView Error]:", err);
    }
  }
};

/**
 * Track navigation menu and link clicks
 */
export const trackNavigationClick = ({
  menu_name,
  item_name,
  link_url,
  location = "header",
}: {
  menu_name: string;
  item_name: string;
  link_url: string;
  location?: string;
}) => {
  trackEvent("navigation_click", {
    menu_name,
    item_name,
    link_url,
    button_location: location,
    element_type: "nav_link",
  });
};

/* ==============================================================================
   2. BUTTONS, CTAs & INTERACTIVE COMPONENTS
   ============================================================================== */

/**
 * General button and CTA click tracking
 */
export const trackButtonClick = ({
  button_name,
  button_location,
  element_type = "button",
  link_url,
  click_text,
  ...extra
}: {
  button_name: string;
  button_location: string;
  element_type?: string;
  link_url?: string;
  click_text?: string;
  [key: string]: unknown;
}) => {
  trackEvent("button_click", {
    button_name,
    button_location,
    element_type,
    link_url,
    click_text,
    ...extra,
  });
};

/**
 * Language switcher click
 */
export const trackLanguageSwitch = (
  newLanguage: string,
  previousLanguage?: string
) => {
  trackEvent("language_switch", {
    new_language: newLanguage,
    previous_language: previousLanguage || (newLanguage === "en" ? "hi" : "en"),
    button_location: "language_switcher",
    element_type: "toggle_button",
  });
};

/**
 * Dropdown or select menu interaction
 */
export const trackDropdownSelect = ({
  dropdown_name,
  selected_value,
  location,
}: {
  dropdown_name: string;
  selected_value: string;
  location?: string;
}) => {
  trackEvent("dropdown_select", {
    dropdown_name,
    selected_value,
    button_location: location || "page_filter",
    element_type: "select_dropdown",
  });
};

/**
 * Tab switch interaction
 */
export const trackTabSwitch = ({
  tab_name,
  section,
}: {
  tab_name: string;
  section: string;
}) => {
  trackEvent("tab_switch", {
    tab_name,
    button_location: section,
    element_type: "tab",
  });
};

/* ==============================================================================
   3. COMMUNICATION & CONTACT INTERACTIONS
   ============================================================================== */

/**
 * Track WhatsApp button or consultation link click
 */
export const trackWhatsAppClick = (
  location: string,
  phoneNumber: string = "918178128367",
  messageContext?: string
) => {
  trackEvent("whatsapp_click", {
    contact_type: "whatsapp",
    phone_number: phoneNumber,
    button_location: location,
    message_context: messageContext || "General inquiry",
    element_type: "external_link",
  });
};

/**
 * Track Phone number click (tel:)
 */
export const trackPhoneClick = (
  location: string,
  phoneNumber: string = "+91 81781 28367"
) => {
  trackEvent("phone_click", {
    contact_type: "phone",
    phone_number: phoneNumber,
    button_location: location,
    element_type: "phone_link",
  });
};

/**
 * Track Email click (mailto:)
 */
export const trackEmailClick = (
  location: string,
  emailAddress: string = "support@tulsiveda.com"
) => {
  trackEvent("email_click", {
    contact_type: "email",
    email_address: emailAddress,
    button_location: location,
    element_type: "email_link",
  });
};

/**
 * Track Outbound / External Link click
 */
export const trackExternalLink = ({
  url,
  link_text,
  location,
}: {
  url: string;
  link_text?: string;
  location?: string;
}) => {
  trackEvent("external_link_click", {
    external_url: url,
    link_text: link_text || url,
    button_location: location || "external_link",
    element_type: "link",
  });
};

/* ==============================================================================
   4. FORMS & VALIDATION ERROR TRACKING
   ============================================================================== */

/**
 * Track when a user begins interacting with a form
 */
export const trackFormStart = ({
  form_name,
  form_id,
  form_location,
}: {
  form_name: string;
  form_id?: string;
  form_location?: string;
}) => {
  trackEvent("form_start", {
    form_name,
    form_id: form_id || form_name,
    button_location: form_location || "form",
    element_type: "form",
  });
};

/**
 * Track successful form submission (only after validation passes)
 */
export const trackFormSubmit = ({
  form_name,
  form_id,
  is_success = true,
  error_message,
  ...extra
}: {
  form_name: string;
  form_id?: string;
  is_success?: boolean;
  error_message?: string;
  [key: string]: unknown;
}) => {
  trackEvent("form_submit", {
    form_name,
    form_id: form_id || form_name,
    is_success,
    error_message: error_message || null,
    element_type: "form",
    ...extra,
  });
};

/**
 * Track form validation errors
 */
export const trackFormError = ({
  form_name,
  field_name,
  error_message,
}: {
  form_name: string;
  field_name?: string;
  error_message: string;
}) => {
  trackEvent("form_error", {
    form_name,
    field_name: field_name || "general",
    error_message,
    element_type: "form_validation",
  });
};

/* ==============================================================================
   5. SEARCH TRACKING
   ============================================================================== */

/**
 * Track site searches (product search, review search, etc.)
 */
export const trackSearch = ({
  search_term,
  category,
  results_count,
}: {
  search_term: string;
  category?: string;
  results_count?: number;
}) => {
  if (!search_term || !search_term.trim()) return;
  trackEvent("search", {
    search_term: search_term.trim(),
    search_category: category || "all_products",
    results_count: results_count !== undefined ? results_count : null,
    element_type: "search_input",
  });
  trackMetaSearch({
    search_string: search_term.trim(),
    content_category: category || "all_products",
  });
};

/* ==============================================================================
   6. GA4 STANDARD E-COMMERCE EVENTS
   ============================================================================== */

export type TrackingProductItem = {
  id?: string | number;
  _id?: string | number;
  productId?: string | number;
  product_id?: string | number;
  cartItemId?: string;
  name?: string;
  title?: string;
  productName?: string;
  price?: number;
  discountPrice?: number | null;
  unitPrice?: number;
  category?: string;
  quantity?: number;
  [key: string]: unknown;
};

/**
 * Helper to normalize product objects for GA4 standard ecommerce items array
 */
const formatEcommerceItem = (
  product: TrackingProductItem,
  quantity: number = 1,
  index?: number
) => {
  const itemId =
    product.id ||
    product._id ||
    product.productId ||
    product.product_id ||
    product.cartItemId ||
    "";
  const itemName =
    product.name ||
    product.title ||
    product.productName ||
    "Ayurvedic Formulation";
  const itemPrice = Number(
    product.discountPrice ?? product.price ?? product.unitPrice ?? 0
  );
  const itemCategory = product.category || "Ayurveda";

  const formatted: Record<string, unknown> = {
    item_id: String(itemId),
    item_name: itemName,
    item_category: itemCategory,
    price: itemPrice,
    quantity: Math.max(1, Number(quantity) || 1),
  };

  if (index !== undefined) {
    formatted.index = index;
  }

  return formatted;
};

/**
 * Track Product Impression / Catalog List View (view_item_list)
 */
export const trackViewItemList = (
  items: TrackingProductItem[],
  itemListName: string = "Product Catalog"
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl || !items || items.length === 0) return;

    const formattedItems = items.slice(0, 20).map((item, idx) =>
      formatEcommerceItem(item, 1, idx + 1)
    );

    dl.push({ ecommerce: null }); // Clear previous ecommerce object
    dl.push({
      event: "view_item_list",
      ecommerce: {
        item_list_name: itemListName,
        items: formattedItems,
      },
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackViewItemList Error]:", err);
    }
  }
};

/**
 * Track Product Selection from a list (select_item)
 */
export const trackSelectItem = (
  product: TrackingProductItem,
  index?: number,
  itemListName: string = "Product Catalog"
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl || !product) return;

    const formattedItem = formatEcommerceItem(product, 1, index);

    dl.push({ ecommerce: null });
    dl.push({
      event: "select_item",
      ecommerce: {
        item_list_name: itemListName,
        items: [formattedItem],
      },
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackSelectItem Error]:", err);
    }
  }
};

/**
 * Track Product Detail View (view_item)
 */
export const trackViewItem = (product: TrackingProductItem) => {
  try {
    const dl = getSafeDataLayer();
    if (!product) return;

    const item = formatEcommerceItem(product, 1);
    const itemPrice = item.price as number;

    if (dl) {
      dl.push({ ecommerce: null });
      dl.push({
        event: "view_item",
        ecommerce: {
          currency: "INR",
          value: itemPrice,
          items: [item],
        },
        page_location: typeof window !== "undefined" ? window.location.href : "",
        page_path: typeof window !== "undefined" ? window.location.pathname : "",
        timestamp: new Date().toISOString(),
      });
    }

    trackMetaViewContent({
      content_ids: [String(item.item_id)],
      content_name: String(item.item_name),
      value: itemPrice,
      currency: "INR",
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackViewItem Error]:", err);
    }
  }
};

/**
 * Track Add to Cart (add_to_cart)
 */
export const trackAddToCart = (
  product: TrackingProductItem,
  quantity: number = 1
) => {
  try {
    const dl = getSafeDataLayer();
    if (!product) return;

    const item = formatEcommerceItem(product, quantity);
    const totalValue = (item.price as number) * (item.quantity as number);

    if (dl) {
      dl.push({ ecommerce: null });
      dl.push({
        event: "add_to_cart",
        ecommerce: {
          currency: "INR",
          value: totalValue,
          items: [item],
        },
        page_location: typeof window !== "undefined" ? window.location.href : "",
        page_path: typeof window !== "undefined" ? window.location.pathname : "",
        timestamp: new Date().toISOString(),
      });
    }

    trackMetaAddToCart({
      content_ids: [String(item.item_id)],
      content_name: String(item.item_name),
      value: totalValue,
      currency: "INR",
      num_items: item.quantity as number,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackAddToCart Error]:", err);
    }
  }
};

/**
 * Track Remove from Cart (remove_from_cart)
 */
export const trackRemoveFromCart = (
  product: TrackingProductItem,
  quantity: number = 1
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl || !product) return;

    const item = formatEcommerceItem(product, quantity);
    const totalValue = (item.price as number) * (item.quantity as number);

    dl.push({ ecommerce: null });
    dl.push({
      event: "remove_from_cart",
      ecommerce: {
        currency: "INR",
        value: totalValue,
        items: [item],
      },
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackRemoveFromCart Error]:", err);
    }
  }
};

/**
 * Track View Cart (view_cart)
 */
export const trackViewCart = (
  cartItems: TrackingProductItem[],
  cartTotal?: number
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl || !cartItems || cartItems.length === 0) return;

    const formattedItems = cartItems.map((item) =>
      formatEcommerceItem(item, item.quantity || 1)
    );
    const totalValue =
      cartTotal !== undefined
        ? Number(cartTotal)
        : formattedItems.reduce(
            (acc, item) =>
              acc + (item.price as number) * (item.quantity as number),
            0
          );

    dl.push({ ecommerce: null });
    dl.push({
      event: "view_cart",
      ecommerce: {
        currency: "INR",
        value: totalValue,
        items: formattedItems,
      },
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackViewCart Error]:", err);
    }
  }
};

/**
 * Track Begin Checkout (begin_checkout)
 */
export const trackBeginCheckout = (
  cartItems: TrackingProductItem[],
  cartTotal?: number
) => {
  try {
    const dl = getSafeDataLayer();
    if (!cartItems || cartItems.length === 0) return;

    const formattedItems = cartItems.map((item) =>
      formatEcommerceItem(item, item.quantity || 1)
    );
    const totalValue =
      cartTotal !== undefined
        ? Number(cartTotal)
        : formattedItems.reduce(
            (acc, item) =>
              acc + (item.price as number) * (item.quantity as number),
            0
          );

    if (dl) {
      dl.push({ ecommerce: null });
      dl.push({
        event: "begin_checkout",
        ecommerce: {
          currency: "INR",
          value: totalValue,
          items: formattedItems,
        },
        page_location: typeof window !== "undefined" ? window.location.href : "",
        page_path: typeof window !== "undefined" ? window.location.pathname : "",
        timestamp: new Date().toISOString(),
      });
    }

    const numItems = formattedItems.reduce(
      (acc, item) => acc + (Number(item.quantity) || 1),
      0
    );
    const contentIds = formattedItems
      .map((item) => String(item.item_id))
      .filter(Boolean);

    trackMetaInitiateCheckout({
      value: totalValue,
      currency: "INR",
      num_items: numItems,
      content_ids: contentIds,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackBeginCheckout Error]:", err);
    }
  }
};

/**
 * Track Shipping Info Step (add_shipping_info)
 */
export const trackAddShippingInfo = (
  shippingMethod: string = "Standard Courier Delivery",
  cartItems: TrackingProductItem[] = [],
  cartTotal?: number
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl) return;

    const formattedItems = cartItems.map((item) =>
      formatEcommerceItem(item, item.quantity || 1)
    );
    const totalValue =
      cartTotal !== undefined
        ? Number(cartTotal)
        : formattedItems.reduce(
            (acc, item) =>
              acc + (item.price as number) * (item.quantity as number),
            0
          );

    dl.push({ ecommerce: null });
    dl.push({
      event: "add_shipping_info",
      ecommerce: {
        currency: "INR",
        value: totalValue,
        shipping_tier: shippingMethod,
        items: formattedItems,
      },
      page_location: typeof window !== "undefined" ? window.location.href : "",
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackAddShippingInfo Error]:", err);
    }
  }
};

/**
 * Track Payment Option Step (add_payment_info)
 */
export const trackAddPaymentInfo = (
  paymentType: string, // "cod" | "razorpay"
  cartItems: TrackingProductItem[] = [],
  cartTotal?: number
) => {
  try {
    const dl = getSafeDataLayer();

    const formattedItems = cartItems.map((item) =>
      formatEcommerceItem(item, item.quantity || 1)
    );
    const totalValue =
      cartTotal !== undefined
        ? Number(cartTotal)
        : formattedItems.reduce(
            (acc, item) =>
              acc + (item.price as number) * (item.quantity as number),
            0
          );

    if (dl) {
      dl.push({ ecommerce: null });
      dl.push({
        event: "add_payment_info",
        ecommerce: {
          currency: "INR",
          value: totalValue,
          payment_type:
            paymentType === "cod"
              ? "Cash on Delivery"
              : "Prepaid Online (Razorpay)",
          items: formattedItems,
        },
        page_location: typeof window !== "undefined" ? window.location.href : "",
        page_path: typeof window !== "undefined" ? window.location.pathname : "",
        timestamp: new Date().toISOString(),
      });
    }

    const contentIds = formattedItems
      .map((item) => String(item.item_id))
      .filter(Boolean);

    trackMetaAddPaymentInfo({
      value: totalValue,
      currency: "INR",
      content_ids: contentIds,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackAddPaymentInfo Error]:", err);
    }
  }
};

export type TrackingOrderPayload = {
  orderId?: string | number;
  order_id?: string | number;
  id?: string | number;
  _id?: string | number;
  amount?: number;
  total?: number;
  tax?: number;
  shipping?: number;
  paymentMethod?: string;
  couponCode?: string;
  items?: TrackingProductItem[];
  [key: string]: unknown;
};

/**
 * Track Order Purchase (purchase)
 * Fires upon successful COD placement or Razorpay payment verification
 */
export const trackPurchase = (
  order: TrackingOrderPayload,
  cartItems?: TrackingProductItem[]
) => {
  try {
    const dl = getSafeDataLayer();
    if (!order) return;

    const transactionId =
      order.orderId ||
      order.order_id ||
      order.id ||
      order._id ||
      `order_${Date.now()}`;
    const totalValue = Number(order.amount ?? order.total ?? 0);
    const taxValue = Number(order.tax ?? 0);
    const shippingValue = Number(
      order.shipping ?? (order.paymentMethod === "cod" ? 50 : 0)
    );

    const rawItems =
      cartItems && cartItems.length > 0
        ? cartItems
        : Array.isArray(order.items)
        ? order.items
        : [];

    const formattedItems = rawItems.map((item: TrackingProductItem) =>
      formatEcommerceItem(item, item.quantity || 1)
    );

    if (dl) {
      dl.push({ ecommerce: null });
      dl.push({
        event: "purchase",
        ecommerce: {
          transaction_id: String(transactionId),
          value: totalValue,
          tax: taxValue,
          shipping: shippingValue,
          currency: "INR",
          coupon: order.couponCode || undefined,
          items: formattedItems,
        },
        page_location: typeof window !== "undefined" ? window.location.href : "",
        page_path: typeof window !== "undefined" ? window.location.pathname : "",
        timestamp: new Date().toISOString(),
      });
    }

    const contentIds = formattedItems
      .map((item) => String(item.item_id))
      .filter(Boolean);
    const numItems = formattedItems.reduce(
      (acc, item) => acc + (Number(item.quantity) || 1),
      0
    );

    trackMetaPurchase({
      value: totalValue,
      currency: "INR",
      content_ids: contentIds,
      order_id: String(transactionId),
      num_items: numItems,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackPurchase Error]:", err);
    }
  }
};

/* ==============================================================================
   7. AUTHENTICATION & USER VERIFICATION
   ============================================================================== */

/**
 * Track user login
 */
export const trackLogin = (method: string = "sms_otp") => {
  trackEvent("login", {
    method,
    button_location: "auth_portal",
  });
};

/**
 * Track user registration / signup
 */
export const trackSignUp = (method: string = "sms_otp") => {
  trackEvent("sign_up", {
    method,
    button_location: "auth_portal",
  });
};

/**
 * Track user mobile / identity verification (Backward compatible)
 */
export const trackUserVerified = (
  userId: string | number,
  method: string = "sms_otp"
) => {
  try {
    const dl = getSafeDataLayer();
    if (!dl || !userId) return;

    // Mask phone number to avoid pushing raw PII if userId looks like a 10-digit number
    const strId = String(userId);
    const maskedId =
      strId.length === 10 && /^\d+$/.test(strId)
        ? `user_xxx${strId.slice(-4)}`
        : strId;

    dl.push({
      event: "user_verified",
      user_id: maskedId,
      verification_method: method,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[GTM trackUserVerified Error]:", err);
    }
  }
};

/* ==============================================================================
   8. ENGAGEMENT, REWARDS & SUPPORT
   ============================================================================== */

/**
 * Track coupon code application
 */
export const trackCouponApply = (
  couponCode: string,
  isSuccess: boolean,
  discountAmount?: number
) => {
  trackEvent("apply_coupon", {
    coupon_code: couponCode.toUpperCase().trim(),
    is_success: isSuccess,
    discount_amount: discountAmount || 0,
    button_location: "checkout_cart",
  });
};

/**
 * Track Spin to Win gamification events
 */
export const trackSpinWheel = ({
  action,
  prize_amount,
  reward_type = "tulsi_coins",
}: {
  action: "open" | "spin" | "claimed" | "already_spun";
  prize_amount?: number;
  reward_type?: string;
}) => {
  trackEvent("spin_to_win", {
    action,
    prize_amount: prize_amount !== undefined ? prize_amount : null,
    reward_type,
    button_location: "spin_wheel_modal",
  });
};

/**
 * Track Support ticket interactions
 */
export const trackSupportTicket = ({
  action,
  ticket_id,
}: {
  action: "view" | "submit" | "send_message" | "create_ticket";
  ticket_id?: string;
}) => {
  trackEvent("support_ticket_interaction", {
    action,
    ticket_id: ticket_id || null,
    button_location: "support_center",
  });
};
