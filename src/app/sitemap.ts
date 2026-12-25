import type { MetadataRoute } from "next";
import { getAllPostMeta } from "@/lib/posts";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  for (const language of ["ko", "en"] as const) {
    entries.push({ url: siteUrl(language) });
    // 영어 목록에는 실제 번역이 있는 글만 들어가므로 미번역 안내가 섞이지 않는다.
    for (const { slug } of await getAllPostMeta(language)) {
      entries.push({ url: siteUrl(language, slug) });
    }
  }
  return entries;
}
