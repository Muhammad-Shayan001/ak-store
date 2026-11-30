import { MetadataRoute } from "next";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site-url";

const siteUrl = getSiteUrl() || "https://ak-store-red.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = [
    { url: `${siteUrl}/`, changeFrequency: "weekly" as const, priority: 1.0 },
    { url: `${siteUrl}/shop`, changeFrequency: "daily" as const, priority: 0.9 },
    { url: `${siteUrl}/track-order`, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly" as const, priority: 0.6 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly" as const, priority: 0.6 },
    { url: `${siteUrl}/shipping-returns`, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: `${siteUrl}/privacy-policy`, changeFrequency: "yearly" as const, priority: 0.3 },
    { url: `${siteUrl}/terms`, changeFrequency: "yearly" as const, priority: 0.3 },
  ];

  try {
    const adminDb = createAdminSupabaseClient();
    const { data: products } = await adminDb
      .from("products")
      .select("slug, updated_at")
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })
      .limit(500);

    const productPages = (products ?? []).map((p) => ({
      url: `${siteUrl}/product/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

    return [...staticPages, ...productPages];
  } catch {
    return staticPages;
  }
}
