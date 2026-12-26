import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { hideLanguageSwitch } from "../src/lib/build-flags.mjs";
import { listPostFiles, readPostSources } from "../src/lib/post-files.mjs";

const postsDir = path.resolve(process.env.POSTS_DIR ?? "content/posts");
const basePath = process.env.BASE_PATH ?? "";
const sources = readPostSources(postsDir, process.env.OMIT_DRAFTS === "true");
const english = sources.filter((source) => source.language === "en");
const originals = sources.filter((source) => source.language === "ko");
const englishHome = fs.readFileSync("out/en/index.html", "utf8");
assert.match(englishHome, /<html[^>]*lang="en"/);
assert.match(englishHome, /All posts/);
if (!english.length)
  assert.match(englishHome, /English translations are coming soon/);

// JS를 실행하지 않은 실제 export HTML에서 읽기·언어 이동 링크를 확인한다.
// 문자열 includes는 Next의 직렬화 스크립트만 맞아도 통과할 수 있어 DOM을 사용한다.
function staticDocument(html) {
  return new JSDOM(html).window.document;
}
function hasLink(document, href) {
  return Array.from(document.querySelectorAll("a")).some(
    (link) => link.getAttribute("href") === href,
  );
}
function assertLink(document, href) {
  assert.ok(hasLink(document, href), `Missing static link: ${href}`);
}
// 헤더 언어 전환만 만드는 링크. 숨기는 빌드에서는 없어야 하고 그 밖에서는 있어야 한다.
function assertLanguageSwitchLink(document, href) {
  assert.equal(
    hasLink(document, href),
    !hideLanguageSwitch,
    `${hideLanguageSwitch ? "Unexpected" : "Missing"} language switch link: ${href}`,
  );
}
const enHome = staticDocument(englishHome);
assert.equal(enHome.querySelector("h1")?.textContent, "All posts");
const home = staticDocument(fs.readFileSync("out/index.html", "utf8"));
assertLanguageSwitchLink(home, `${basePath}/en/`);
assert.ok(
  home.querySelector('head meta[name="google-site-verification"]')?.content,
);

// 사이트맵의 주소가 실제 배포 경로와 일치하고 초안·안내 페이지가 섞이지 않는지 확인한다.
const origin = new URL(home.querySelector('meta[property="og:image"]').content)
  .origin;
const siteBase = origin + basePath;
const expectedUrls = [];
function checkCanonical(document, url) {
  assert.equal(document.querySelector('head link[rel="canonical"]')?.href, url);
  assert.doesNotMatch(
    document.querySelector('meta[name="robots"]')?.content ?? "",
    /noindex/i,
  );
  expectedUrls.push(url);
}
checkCanonical(home, `${siteBase}/`);
checkCanonical(enHome, `${siteBase}/en/`);
const sitemap = new JSDOM(fs.readFileSync("out/sitemap.xml", "utf8"), {
  contentType: "application/xml",
}).window.document;
assert.equal(
  sitemap.documentElement.namespaceURI,
  "http://www.sitemaps.org/schemas/sitemap/0.9",
);
const urls = Array.from(
  sitemap.querySelectorAll("urlset > url > loc"),
  (loc) => loc.textContent,
);

for (const language of ["ko", "en"]) {
  const expected = sources.filter((source) => source.language === language);
  const index = JSON.parse(
    fs.readFileSync(
      `out/search-index${language === "en" ? ".en" : ""}.json`,
      "utf8",
    ),
  );
  assert.deepEqual(
    index.map((doc) => doc.slug).sort(),
    expected.map((source) => source.slug).sort(),
  );
  for (const source of expected) {
    const prefix = language === "en" ? "en/" : "";
    const html = fs.readFileSync(
      `out/${prefix}posts/${source.slug}/index.html`,
      "utf8",
    );
    assert.ok(html.includes(`lang="${language}"`));
    const document = staticDocument(html);
    const postPath = `posts/${encodeURIComponent(source.slug)}/`;
    checkCanonical(document, `${siteBase}/${prefix}${postPath}`);
    assert.equal(
      document.querySelector('link[hreflang="en"]')?.href,
      source.hasEnglish ? `${siteBase}/en/${postPath}` : undefined,
    );
    // 공유 미리보기: og:image는 절대 주소이고, 가리키는 PNG가 실제로 export돼 있어야 한다.
    const ogImage = document
      .querySelector('meta[property="og:image"]')
      ?.getAttribute("content");
    assert.ok(
      ogImage?.startsWith("https://") &&
        ogImage.endsWith(
          `${basePath}/og/${language}/${encodeURIComponent(source.slug)}.png`,
        ),
      `Missing og:image: ${language}/${source.slug} (${ogImage})`,
    );
    assert.equal(
      fs
        .readFileSync(`out/og/${language}/${source.slug}.png`)
        .subarray(1, 4)
        .toString(),
      "PNG",
    );
    if (language === "en") {
      assert.equal(
        document.querySelector("article h1")?.textContent,
        source.frontmatter.title,
      );
      assertLanguageSwitchLink(
        document,
        `${basePath}/posts/${encodeURIComponent(source.slug)}/`,
      );
      const legacy = fs.readFileSync(
        `out/posts/${source.slug}/en/index.html`,
        "utf8",
      );
      assert.ok(
        legacy.includes(
          `${basePath}/en/posts/${encodeURIComponent(source.slug)}/`,
        ),
      );
      assertLink(
        staticDocument(legacy),
        `${basePath}/en/posts/${encodeURIComponent(source.slug)}/`,
      );
      for (const [kind, names] of [
        ["category", [source.category]],
        ["tag", source.frontmatter.tags],
      ]) {
        for (const name of names)
          assert.ok(fs.existsSync(`out/en/${kind}/${name}/index.html`));
      }
    }
  }
}

assert.deepEqual(urls.sort(), expectedUrls.sort());

for (const file of listPostFiles(postsDir)) {
  if (!english.some((source) => source.slug === file.slug)) {
    const englishPath = `out/en/posts/${file.slug}/index.html`;
    if (originals.some((source) => source.slug === file.slug)) {
      const notice = fs.readFileSync(englishPath, "utf8");
      assert.match(notice, /<html[^>]*lang="en"/);
      assert.match(notice, /data-testid="translation-unavailable"/);
      assert.match(notice, /<meta name="robots" content="noindex/);
      assert.doesNotMatch(notice, /<article\b/);
      assert.equal(fs.existsSync(`out/og/en/${file.slug}.png`), false);
      assert.ok(
        notice.includes(`${basePath}/posts/${encodeURIComponent(file.slug)}/`),
      );
    } else {
      assert.equal(fs.existsSync(englishPath), false);
    }
    assert.equal(fs.existsSync(`out/posts/${file.slug}/en/index.html`), false);
  }
}
assert.ok(fs.existsSync("out/404.html"));
// GA4 스크립트는 측정 ID를 넣은 빌드에만 있어야 한다. 404는 루트 레이아웃이 따로라 함께 확인한다.
const gaId = process.env.NEXT_PUBLIC_GA_ID;
for (const page of ["index.html", "en/index.html", "404.html"]) {
  const gtag = staticDocument(
    fs.readFileSync(`out/${page}`, "utf8"),
  ).querySelector('link[rel="preload"][href*="googletagmanager.com/gtag/js"]');
  assert.equal(
    gtag?.href,
    gaId ? `https://www.googletagmanager.com/gtag/js?id=${gaId}` : undefined,
    `GA4 script: ${page}`,
  );
}
assert.ok(fs.existsSync("out/og/ko/index.png"));
assert.ok(fs.existsSync("out/og/en/index.png"));
console.log(
  `[static-export] verified ${sources.length} pages, ${english.length} English posts, ${urls.length} sitemap URLs, both indexes and legacy links.`,
);

const site = JSON.parse(
  home.querySelector('script[type="application/ld+json"]').textContent,
);
assert.equal(site["@type"], "WebSite");
assert.equal(
  site.name,
  home.querySelector('meta[property="og:site_name"]').content,
);
assert.equal(site.url, siteBase + "/");
assert.ok(
  fs
    .readFileSync("out/robots.txt", "utf8")
    .includes("Sitemap: " + siteBase + "/sitemap.xml"),
);
if (!basePath) {
  assert.ok(!fs.existsSync("out/first-message-experiment"));
  assert.ok(fs.existsSync("out/favicon.ico"));
  assert.ok(fs.existsSync("out/icon.png"));
  for (const url of urls) {
    const pathname = new URL(url).pathname;
    const legacy = staticDocument(
      fs.readFileSync(
        path.join("out/blog", decodeURIComponent(pathname), "index.html"),
        "utf8",
      ),
    );
    assert.equal(legacy.querySelector('link[rel="canonical"]').href, url);
    assertLink(legacy, pathname);
    assert.equal(
      legacy.querySelector('meta[http-equiv="refresh"]').content,
      "0;url=" + pathname,
    );
  }
}
