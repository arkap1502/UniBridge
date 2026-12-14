import { NextResponse, type NextRequest } from "next/server";

const isDev = process.env.NODE_ENV !== "production";
/** Temporary: DEV_AUTH_BYPASS=true opens /dashboard without a session (dev only). */
const authBypass = isDev && process.env.DEV_AUTH_BYPASS === "true";

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "manifest-src 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const sessionCookie = isDev ? "ub.sid" : "__Host-ub.sid";
  const { pathname } = request.nextUrl;

  if (!authBypass && pathname.startsWith("/dashboard") && !request.cookies.get(sessionCookie)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Admin portal: a cheap cookie check here, with the real role and second-factor
  // checks in the server layout and every API route.
  const adminPublic = pathname === "/admin/login" || pathname.startsWith("/admin/invite/");
  if (
    !authBypass &&
    pathname.startsWith("/admin") &&
    !adminPublic &&
    !request.cookies.get(sessionCookie)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  // Only the call room needs the devices: denying them everywhere else makes
  // the browser report a permanent block, so the prompt never appears there.
  const needsDevices = pathname.startsWith("/meet/");
  const devices = needsDevices ? "camera=(self), microphone=(self)" : "camera=(), microphone=()";

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("content-security-policy", csp);
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("x-frame-options", "DENY");
  response.headers.set("referrer-policy", "strict-origin-when-cross-origin");
  response.headers.set("permissions-policy", `${devices}, geolocation=()`);
  response.headers.set("cross-origin-opener-policy", "same-origin");
  response.headers.set("cross-origin-resource-policy", "same-origin");
  response.headers.set("x-permitted-cross-domain-policies", "none");
  response.headers.set("x-dns-prefetch-control", "off");
  // Personal pages must not sit in a browser or shared proxy cache.
  if (request.cookies.get(sessionCookie)) {
    response.headers.set("cache-control", "no-store, max-age=0");
  }
  if (!isDev) {
    response.headers.set(
      "strict-transport-security",
      "max-age=31536000; includeSubDomains; preload",
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
