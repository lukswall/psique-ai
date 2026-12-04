export const PROTECTED_PREFIXES = ["/app", "/onboarding"] as const;
export const AUTH_PATHS = ["/login", "/signup", "/forgot-password"] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some((path) => pathname === path);
}

export function safeNextPath(value: string | null | undefined, fallback = "/app"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  if (value.includes("\\") || value.startsWith("/login") || value.startsWith("/signup")) {
    return fallback;
  }

  return value;
}

export function loginPath(nextPath?: string): string {
  if (!nextPath) {
    return "/login";
  }
  return `/login?next=${encodeURIComponent(safeNextPath(nextPath))}`;
}
