// GitHub Pages는 경로별 301을 지원하지 않는다. 실제로 내보낸 페이지만
// 이전 주소와 연결해, 초안이나 존재하지 않는 주소는 그대로 404로 남긴다.
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";

if (!process.env.BASE_PATH) {
  const home = new JSDOM(fs.readFileSync("out/index.html", "utf8")).window
    .document;
  const origin = new URL(home.querySelector('link[rel="canonical"]').href)
    .origin;
  const verification = home.querySelector(
    'meta[name="google-site-verification"]',
  ).outerHTML;
  const legacy = "out/blog";
  const files = fs.readdirSync("out", { recursive: true, encoding: "utf8" });

  for (const file of files) {
    if (!/^(?:(?:en|posts|category|tag)\/.*)?index\.html$/.test(file)) continue;
    const segments = file.split("/").slice(0, -1);
    const parts = segments.map(encodeURIComponent);
    // 이전 영어 주소는 중간 안내 페이지를 거치지 않는다.
    if (parts.length === 3 && parts[0] === "posts" && parts[2] === "en") {
      parts.unshift(parts.pop());
    }
    const target = "/" + (parts.length ? parts.join("/") + "/" : "");
    const output = path.join(legacy, file);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(
      output,
      `<!doctype html>
<html lang="${parts[0] === "en" ? "en" : "ko"}"><head>
<meta charset="utf-8">
${target === "/" ? verification : ""}
<title>read0more</title>
<link rel="canonical" href="${origin}${target}">
<script>location.replace("${target}" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body><a href="${target}">${target}</a></body></html>`,
    );
  }

  // 외부에 이미 공유된 이미지와 이전 글에서 참조한 파일 주소도 유지한다.
  for (const name of fs.readdirSync("public")) {
    if (name === "media" || name.startsWith("search-index")) continue;
    fs.cpSync(path.join("public", name), path.join(legacy, name), {
      recursive: true,
    });
  }
  fs.cpSync(
    "out/media/first-message-experiment",
    path.join(legacy, "first-message-experiment"),
    { recursive: true },
  );
  fs.cpSync("out/og", path.join(legacy, "og"), { recursive: true });
}
