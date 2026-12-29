import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "nodemailer"],
  outputFileTracingIncludes: {
    "/api/submit": ["./fonts/**/*", "./public/boyd-electric-logo.png"],
    "/api/emergency-contact": ["./fonts/**/*", "./public/boyd-electric-logo.png"],
  },
};

export default nextConfig;
