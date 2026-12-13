import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV !== "production";

/** Origin of the API so the browser CSP can reach it. */
const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1")
      .origin;
  } catch {
    return "http://localhost:4000";
  }
})();

/**
 * Next.js without nonces requires `'unsafe-inline'` for its bootstrap scripts
 * and Tailwind's inline styles; `'unsafe-eval'` is only needed in development.
 * Midtrans Snap is loaded from these hosts, and lesson materials can embed
 * YouTube/Canva/Drive/PDF (blob) so frames and images must allow them.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://app.midtrans.com https://app.sandbox.midtrans.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} https://app.midtrans.com https://app.sandbox.midtrans.com https://api.midtrans.com https://api.sandbox.midtrans.com https://raw.githubusercontent.com${
    isDev ? " ws: http://localhost:*" : ""
  }`,
  "media-src 'self' blob: data: https:",
  "frame-src 'self' blob: data: https:",
  // read-excel-file/write-excel-file build their parser workers from Blob URLs.
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  // HSTS only in production; sending it from localhost can be cached by
  // browsers and break other local projects.
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Help articles (.md) are read from disk at request time by
  // /api/help. Make sure they ship with the server output even in a
  // traced/standalone-style deployment.
  outputFileTracingIncludes: {
    "/api/help/**": ["./src/help-docs/**/*"],
  },
  // Old bookmarks and links to /app/curriculum still work after the page
  // moved to /app/syllabus.
  async redirects() {
    return [
      {
        source: "/app/curriculum/:path*",
        destination: "/app/syllabus/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
