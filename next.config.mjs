import createNextIntlPlugin from "next-intl/plugin";
export default createNextIntlPlugin("./i18n/request.ts")({
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "512kb" } },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/Resume.pdf", destination: "/cv" }],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      {
        source: "/:locale(en|am)/contact-me",
        destination: "/:locale/contact",
        permanent: true,
      },
      {
        source: "/:locale(en|am)/dashboard/:rest*",
        destination: "/admin",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...["/admin/:path*", "/api/auth/:path*", "/api/admin/:path*"].map(
        (source) => ({
          source,
          headers: [
            { key: "Cache-Control", value: "private, no-store" },
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ],
        }),
      ),
    ];
  },
});
