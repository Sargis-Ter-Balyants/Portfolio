import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { deploymentStage, siteOrigin } from "./lib/environment";
const intl = createMiddleware(routing);
export function proxy(request: NextRequest) {
  const segment = request.nextUrl.pathname.split("/")[1];
  if (
    segment === "admin" &&
    request.method === "POST" &&
    request.headers.get("origin") !== (siteOrigin() ?? request.nextUrl.origin)
  ) {
    return NextResponse.json(
      { error: "forbidden" },
      {
        status: 403,
        headers: {
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  }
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
  headers.set("x-portfolio-locale", segment === "am" ? "am" : "en");
  const response =
    segment === "am" || segment === "en"
      ? intl(new NextRequest(request.url, { headers }))
      : NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  if (deploymentStage() === "preview")
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export const config = {
  matcher: ["/", "/en/:path*", "/am/:path*", "/admin/:path*"],
};
