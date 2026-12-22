import crypto from "crypto";

const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1682678210318334";
const META_GRAPH_API_VERSION = "v21.0";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

function normalizePhone(phone?: string): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  // Prefix 91 for 10-digit Indian numbers
  return digits.length === 10 ? `91${digits}` : digits;
}

export interface MetaCapiUserData {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  clientIp?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  externalId?: string;
}

export interface MetaCapiEventInput {
  eventName: string;
  eventId: string;
  eventSourceUrl?: string;
  customData?: Record<string, unknown>;
  userData?: MetaCapiUserData;
}

/**
 * Sends a server-side event to Meta Conversions API (CAPI) with event_id for deduplication.
 * Gracefully no-ops if META_CAPI_ACCESS_TOKEN is not configured.
 */
export async function sendMetaCapiEvent({
  eventName,
  eventId,
  eventSourceUrl,
  customData = {},
  userData = {},
}: MetaCapiEventInput): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;
  if (!accessToken) {
    return { success: true, skipped: true };
  }

  try {
    const hashedUserData: Record<string, unknown> = {};

    if (userData.email) hashedUserData.em = [sha256(userData.email)];
    const normPhone = normalizePhone(userData.phone);
    if (normPhone) hashedUserData.ph = [sha256(normPhone)];
    if (userData.firstName) hashedUserData.fn = [sha256(userData.firstName)];
    if (userData.lastName) hashedUserData.ln = [sha256(userData.lastName)];
    if (userData.city) hashedUserData.ct = [sha256(userData.city)];
    if (userData.state) hashedUserData.st = [sha256(userData.state)];
    if (userData.zip) hashedUserData.zp = [sha256(userData.zip)];
    if (userData.country) hashedUserData.country = [sha256(userData.country)];
    if (userData.externalId) hashedUserData.external_id = [sha256(userData.externalId)];

    if (userData.clientIp) hashedUserData.client_ip_address = userData.clientIp;
    if (userData.userAgent) hashedUserData.client_user_agent = userData.userAgent;
    if (userData.fbp) hashedUserData.fbp = userData.fbp;
    if (userData.fbc) hashedUserData.fbc = userData.fbc;

    const payload: Record<string, unknown> = {
      data: [
        {
          event_name: eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: eventId,
          action_source: "website",
          ...(eventSourceUrl ? { event_source_url: eventSourceUrl } : {}),
          user_data: hashedUserData,
          custom_data: customData,
        },
      ],
    };

    if (process.env.META_CAPI_TEST_EVENT_CODE) {
      payload.test_event_code = process.env.META_CAPI_TEST_EVENT_CODE;
    }

    const url = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(accessToken)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("META_CAPI_HTTP_ERROR:", res.status, errBody);
      return { success: false, error: errBody || `HTTP ${res.status}` };
    }

    return { success: true };
  } catch (error: any) {
    console.error("META_CAPI_ERROR:", error?.message || error);
    return { success: false, error: error?.message || "Failed to send Meta CAPI event" };
  }
}
