import type { MetadataRoute } from "next";
import { apiUrl } from "@hexapixora/sdk/server";
import { siteUrl } from "@/lib/site-url";

// Built on request, never at deploy time: a deploy that ran while the API was
// asleep once stored a list without any page or article, and it was served for
// days.
export const dynamic = "force-dynamic";

// A failed call must fail the sitemap too. Search engines keep the last list
// they read and come back; a short list tells them the other pages are gone.
async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path), { cache: "no-store" });
  if (!res.ok) throw new Error(`Sitemap: ${path} answered ${res.status}`);
  return (await res.json()) as T;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pagesRes, blogsRes] = await Promise.all([
    getJson<{ data?: any[] }>("/pages"),
    getJson<{ data?: any[] }>("/blogs?published=true&limit=1000"),
  ]);

  const pages = pagesRes?.data ?? [];
  const blogs = blogsRes?.data ?? [];

  // Static, always-present routes.
  const staticEntries: MetadataRoute.Sitemap = [
    { url: siteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: siteUrl("/insights"), changeFrequency: "daily", priority: 0.8 },
  ];

  // CMS-authored pages rendered at /[slug]. Skip "home" if present — it maps
  // to "/" which is already listed above.
  const pageEntries: MetadataRoute.Sitemap = pages
    .filter((p) => p?.slug && p.slug !== "home")
    .map((p) => ({
      url: siteUrl(`/${p.slug}`),
      lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  const blogEntries: MetadataRoute.Sitemap = blogs
    .filter((b) => b?.slug)
    .map((b) => ({
      url: siteUrl(`/insights/${b.slug}`),
      lastModified: b.updatedAt
        ? new Date(b.updatedAt)
        : b.publishDate
          ? new Date(b.publishDate)
          : undefined,
      changeFrequency: "monthly",
      priority: 0.6,
    }));

  return [...staticEntries, ...pageEntries, ...blogEntries];
}
