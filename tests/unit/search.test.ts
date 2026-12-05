import { expect, test } from "vitest";
import { searchDocs, makeSnippet, matchTags } from "@/lib/search";
import type { SearchDoc } from "@/lib/types";

const docs: SearchDoc[] = [
  {
    slug: "new",
    title: "새 글",
    description: "",
    categories: ["React"],
    tags: ["Hooks"],
    text: "의존성 배열 Hooks",
  },
  {
    slug: "old",
    title: "이전 글",
    description: "",
    categories: ["React"],
    tags: ["Hooks"],
    text: "hooks 사용법",
  },
];

test("검색은 공백·대소문자를 정규화하고 인덱스의 최신순을 보존한다", () => {
  expect(searchDocs(docs, "  hOoKs ").map((result) => result.slug)).toEqual([
    "new",
    "old",
  ]);
  expect(searchDocs(docs, "의존성").map((result) => result.slug)).toEqual([
    "new",
  ]);
  expect(searchDocs(docs, "   ")).toEqual([]);
  expect(searchDocs(docs, "없는 단어")).toEqual([]);
  expect(searchDocs(docs, "#hooks")).toEqual([]);
});

test("# 검색어는 본문에 같은 글자가 있어도 글 검색에서 빠진다", () => {
  const tagLike = [{ ...docs[0], slug: "hash", text: "#hooks 정리" }];
  expect(searchDocs(tagLike, "#hooks")).toEqual([]);
});

test("# 검색어는 태그 표시명을 대소문자 없이 부분 일치로 고른다", () => {
  const tags = ["WIL", "React", "리팩토링"];
  expect(matchTags(tags, "#wil")).toEqual(["WIL"]);
  expect(matchTags(tags, " #RE ")).toEqual(["React"]);
  expect(matchTags(tags, "#")).toEqual(tags);
  expect(matchTags(tags, "#없음")).toEqual([]);
  expect(matchTags(tags, "React")).toBeNull();
  expect(matchTags(["테스트"], "#test", "en")).toEqual(["테스트"]);
});

test("스니펫은 검색어의 원문을 강조하고 앞뒤 맥락을 보존한다", () => {
  expect(makeSnippet("문맥 속 Hooks 사용법", "hooks")).toEqual([
    { text: "문맥 속 ", isMark: false },
    { text: "Hooks", isMark: true },
    { text: " 사용법…", isMark: false },
  ]);
});

test("스니펫은 검색어 앞 46자와 뒤 66자까지만 남기고 앞이 잘리면 …을 붙인다", () => {
  const plain = "가".repeat(47) + "hooks" + "나".repeat(67);
  expect(makeSnippet(plain, "hooks")).toEqual([
    { text: "…" + "가".repeat(46), isMark: false },
    { text: "hooks", isMark: true },
    { text: "나".repeat(66) + "…", isMark: false },
  ]);
});
