import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
const intl = createMiddleware(routing);
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const scripts =
    process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${scripts}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://github.com",
    "frame-ancestors 'none'",
    "connect-src 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy);
  headers.set("x-nonce", nonce);
  const segment = request.nextUrl.pathname.split("/")[1];
  headers.set("x-portfolio-locale", segment === "am" ? "am" : "en");
  const response =
    segment === "am" || segment === "en"
      ? intl(new NextRequest(request.url, { headers }))
      : NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}
export const config = {
  matcher: ["/", "/en/:path*", "/am/:path*", "/admin/:path*"],
};
