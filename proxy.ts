import { NextRequest, NextResponse } from "next/server";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const adminPath = (process.env.ADMIN_PATH || "").replace(/^\/+|\/+$/g, "");

  // Block direct access to the internal /portal route
  if (pathname === "/portal" || pathname.startsWith("/portal/")) {
    return NextResponse.rewrite(new URL("/not-found", req.url));
  }

  // Rewrite secret ADMIN_PATH from .env to internal /portal
  if (
    adminPath &&
    (pathname === `/${adminPath}` || pathname.startsWith(`/${adminPath}/`))
  ) {
    const suffix = pathname.slice(adminPath.length + 1); // "" or "/orders", etc.
    const targetUrl = req.nextUrl.clone();
    targetUrl.pathname = `/portal${suffix}`;
    return NextResponse.rewrite(targetUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
