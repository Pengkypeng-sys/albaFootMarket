import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_SITE_URL || "https://albafootmarket.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    // Dashboard dan API tidak perlu muncul di mesin pencari.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/login", "/api/"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
