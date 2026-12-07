"use client";

import { usePathname } from "next/navigation";

/**
 * Derives the active admin base path from the current browser URL
 * so the secret ADMIN_PATH from .env is never hardcoded in client code.
 */
export function useAdminBasePath(): string {
  const pathname = usePathname();
  const firstSegment = pathname?.split("/").filter(Boolean)[0] || "";
  return firstSegment ? `/${firstSegment}` : "";
}
