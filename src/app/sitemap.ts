import type { MetadataRoute } from "next";
import { STOCK_UNIVERSE, FEATURED_CATEGORIES, FEATURED_QUESTIONS } from "@/lib/universe";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://chegamju.vercel.app";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/basket`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${base}/methodology`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];

  const brandRoutes: MetadataRoute.Sitemap = STOCK_UNIVERSE.map((s) => ({
    url: `${base}/b/${s.routeSlug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = FEATURED_CATEGORIES.map((c) => ({
    url: `${base}/c/${c.key}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const questionRoutes: MetadataRoute.Sitemap = FEATURED_QUESTIONS.map((q) => ({
    url: `${base}/q/${q.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...brandRoutes, ...categoryRoutes, ...questionRoutes];
}
