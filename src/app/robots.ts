import type { MetadataRoute } from "next";
import { DEFAULT_APP_URL } from "@/shared/config/brand";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = DEFAULT_APP_URL;

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/calculators", "/privacy", "/terms", "/design"],
        disallow: ["/app/", "/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
