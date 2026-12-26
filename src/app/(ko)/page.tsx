import { getAllPostMeta, tagsOf } from "@/lib/posts";
import { PostList } from "@/components/posts/PostList";
import { getUiTranslator } from "@/lib/i18n";
import { SITE_NAME, siteUrl } from "@/lib/site";

export const metadata = {
  alternates: { canonical: siteUrl("ko") },
  verification: { google: "hEgZnZejNbYLe3K-X8IOdLjZ11Zk6O4FygW8nJ1iBDE" },
};

/** 홈 — 전체 글 최신순 목록. */
export default async function Home() {
  const posts = await getAllPostMeta();
  const translate = getUiTranslator("ko");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            alternateName: "read0more",
            url: siteUrl("ko"),
          }).replace(/</g, "\\u003c"),
        }}
      />
      <PostList
        title={translate("allPosts")}
        subtitle={`${translate("postCount", { count: posts.length })} · ${translate("newest")}`}
        posts={posts}
        tags={tagsOf(posts)}
      />
    </>
  );
}
