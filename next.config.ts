import type { NextConfig } from "next";

const buildId = process.env.BUILD_ID || Date.now().toString(36);

const config: NextConfig = {
  generateBuildId: () => buildId,
  // Written into the service worker while building.
  env: { BUILD_ID: buildId },
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "handlebars", "nodemailer", "pg"],
  // Read while running, so the build cannot find them by itself.
  outputFileTracingIncludes: {
    "/api/trpc/*": ["./src/server/mail/templates/*", "./src/server/mail/images/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      // The tracking code is a secret in the URL, so it must not leak or be indexed.
      {
        source: "/t/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default config;
