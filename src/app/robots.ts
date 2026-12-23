import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://ironledger.example";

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
