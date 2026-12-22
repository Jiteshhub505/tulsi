import { NextRequest, NextResponse } from "next/server";
import { sendMetaCapiEvent } from "@/lib/meta-capi";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { eventName, eventId, eventSourceUrl, customData, userData } = body;

    if (!eventName || !eventId) {
      return NextResponse.json(
        { success: false, message: "eventName and eventId are required" },
        { status: 400 }
      );
    }

    const forwardedFor = req.headers.get("x-forwarded-for");
    const clientIp =
      forwardedFor?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;
    const userAgent = req.headers.get("user-agent") || undefined;
    const fbp = req.cookies.get("_fbp")?.value || userData?.fbp;
    const fbc = req.cookies.get("_fbc")?.value || userData?.fbc;

    const result = await sendMetaCapiEvent({
      eventName,
      eventId,
      eventSourceUrl: eventSourceUrl || req.headers.get("referer") || undefined,
      customData: customData || {},
      userData: {
        ...(userData || {}),
        clientIp,
        userAgent,
        fbp,
        fbc,
      },
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("META_CAPI_ROUTE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to process CAPI event" },
      { status: 500 }
    );
  }
}
