# 공통 작업 지침

이 저장소에서 작업하는 Claude Code와 Codex가 함께 따르는 지침이다.

## 지침과 스킬 관리

- 공통 지침의 원본은 `AGENTS.md`다. `CLAUDE.md`는 `@AGENTS.md`로 이 파일을 불러온다.
  지침 변경은 이 파일에 반영하고 에이전트별 사본을 만들지 않는다.
- 저장소 스킬의 원본은 `.claude/skills/<이름>/SKILL.md`다. Codex가 읽는 `.agents/skills`는
  `.claude/skills` 디렉토리를 가리키는 심볼릭 링크다. 스킬 추가·수정·삭제는 원본에서만 한다.
  새 스킬도 두 도구가 같은 파일을 참조하므로 개별 링크나 복사본을 추가하지 않는다.
- 블로그 글을 작성하거나 수정할 때는 `.claude/skills/blog-writing/SKILL.md`를 먼저 읽고 따른다.
- 사용자가 커밋을 요청하면 `.claude/skills/commit/SKILL.md`를 따른다.
  이슈·PR 작업에는 각각 `issue-creator`, `pr-creator` 스킬을 적용한다.

## 개요

read0more의 개인 기술 블로그. `content/posts/`의 마크다운 파일을 **완전한 정적 사이트**
(`output: "export"`)로 빌드하는 Next.js 16(App Router, React 19) 프로젝트이며,
GitHub Actions로 GitHub Pages에 배포한다. 코드 주석은 한국어로 작성되어 있다.

## 명령어

```bash
npm run dev          # 개발 서버 (predev → 검색 인덱스 빌드 먼저 실행)
npm run build        # 검색 인덱스 → 정적 export → postbuild 정적 산출물 검증
npm run start        # 빌드된 out/ 을 BASE_PATH(기본 루트) 경로로 로컬 서빙
npm run lint         # eslint
npm run type-check   # tsc --noEmit (타입 체크만)
npm run format       # prettier --write . (전체 포맷 적용)
npm run format:check # prettier --check . (CI 포맷 검사)
npm run check:messages # 번역 키·빈 문구·ICU 구문/변수 일치 검사 (predev/prebuild 자동 실행)
npm run search-index # public/search-index.json 수동 재생성

npm test                       # Vitest 단위 + 통합 테스트 (빌드·브라우저 없이 실행)
npm run test:unit              # 검색·번역·날짜·검증 순수 로직
npm run test:integration       # 콘텐츠/검색 파이프라인 + RTL/MSW UI 동작
npm run test:e2e               # 일반·번역과 /blog 이전 검증, 루트 픽스처 빌드 1회 + :3100
npm run test:e2e:ui            # Playwright UI 모드
npm run test:translations      # 위 E2E 중 번역 폴더 2개만 실행 (로컬용)
npx playwright test tests/e2e/navigation.spec.ts          # 단일 spec 파일
npx playwright test -g "검색"                          # 제목 패턴으로 실행
npx playwright test --project=desktop                  # 데스크톱만 (모바일 = --project=mobile)
```

E2E는 개발 서버가 아니라 **실제 정적 빌드 산출물**(`next build && node scripts/serve-out.mjs`)을 대상으로
돈다 — 프로덕션과 동일하고, URL 인코딩된 비ASCII(한글) 카테고리 경로에서 발생하는
dev 모드 500 문제를 우회한다. 데스크톱 테스트는 1280px, 모바일 전용 시나리오는
`*.mobile.spec.ts`에 분리되어 `mobile` 프로젝트에서 390px로 돈다.
Vitest는 `tests/unit`의 순수 로직과 `tests/integration`의 Node 파이프라인·RTL 통합 테스트를
빌드 없이 실행한다. UI는 jsdom + RTL + user-event, 네트워크 경계는 MSW를 사용한다.
**통합 테스트로 검증할 수 없는 이유가 없으면 E2E에 추가하지 않는다.** 단순 번역 문자열,
개수·초안 필터링·검색 결과·컴포넌트 조건부 렌더링은 낮은 계층에서 검증한다.
영어 E2E는 legacy browser redirect와 모바일 메뉴/검색·언어 이동/새로고침에 한정한다.
404는 SSR/hydration 통합으로, JS 없는 본문·링크는 정적 산출물 DOM 검사로 확인한다.
같은 시나리오를 데스크톱/모바일로 무조건 복제하지 않는다.
기존 44개 각각의 계층 판정·삭제 이유와 미검증 범위는 `docs/testing-strategy.md`를 참고한다.

E2E는 **`content/posts`가 아니라 고정 픽스처 `tests/fixtures/posts/`를 빌드 대상으로 삼는다** —
`playwright.config.ts`가 `POSTS_DIR=tests/fixtures/posts`, `OMIT_DRAFTS=false`, `BASE_PATH=""`를
주입한다. 실제 글을 수정해도 테스트 데이터는 바뀌지 않는다. 일반·번역 E2E는 이 빌드 하나를
공유한다. giscus 설정은 비워 외부 댓글 서비스에 의존하지 않는다. `test:translations`는
같은 설정에서 번역 폴더만 실행하는 로컬 명령이며 CI에서는 중복 실행하지 않는다.

## 아키텍처

**콘텐츠 → 렌더 → 소비**가 모두 빌드 타임에 일어난다:

- `content/posts/<카테고리>/**/*.md` — 글 하나가 마크다운 파일 하나. YAML 프론트매터
  (`title`, `date` ISO-8601, `description`, 선택적 `tags`·`draft`)를 가진다.
  첫 번째 디렉토리가 대표 카테고리이고 하위 폴더는 정리 용도다. 파일명이 slug가 되므로
  폴더 이동으로 URL은 바뀌지 않는다. `src/lib/post-files.mjs`가 재귀 탐색과 중복 slug 검증을
  공유한다. 루트에 놓인 글과 중복 파일명은 초안을 포함해 빌드 오류로 처리한다.
- `src/lib/post-files.mjs` — 파일 탐색·원문/번역 연결·프론트매터 검증·초안 제외를 공유한다.
  `.en.md`는 인접한 원문에 연결하며 제목·설명·본문만 번역하고 작성일·태그·카테고리를 상속한다.
- `src/lib/posts.ts` — `loadAllPosts()`가 원문과 사용 가능한 영어 번역을
  렌더링하고, date 내림차순으로
  정렬한 뒤 **결과를 모듈 레벨 변수에 캐시**한다(빌드 한 번에 여러 번 호출됨). 모든 페이지
  데이터는 여기의 타입드 접근자(`getAllPostMeta`, `getPostBySlug`, `getCategories`, `getAllTags` 등)를 거친다.
- `src/lib/markdown.ts` — unified 파이프라인: `remark-parse → gfm → remark-rehype →
rehype-slug → rehype-extract-toc → autolink-headings → rehype-pretty-code(shiki,
github-light·github-dark 이중 테마) → stringify`. **TOC는 `rehype-slug` 직후에 추출**해 앵커 id와 정확히 일치시킨다.
  검색용 `plainText`(텍스트 노드만, 코드블록 제외)도 함께 만든다.
- **라이브 코드 블록**: ` ```css live file=styles.css ` 처럼 meta에 `live`가 붙은 **연속** 펜스들은
  `remark-live-code.ts`가 하나의 `div[data-live-code]`(파일맵 JSON)로 묶고, 클라이언트
  `useLiveCode.tsx`가 그 자리에 `LiveCode.tsx`(Sandpack `static` 템플릿, iframe 미리보기)를 마운트한다. `file=` 필수,
  `hidden`은 탭에서 숨김, `view=both|preview|code`는 처음 보기 모드(블록 위 버튼으로 독자가 전환, 패널은
  `display`로만 숨겨 상태 유지), `height=<px>`는 그 블록의 편집기·미리보기 높이(기본 480). `rehype-raw`가 hast의 펜스 meta를 버리므로 이 처리는 반드시 remark 단계에 둔다.
- `src/app/(ko)/`는 기존 한국어 URL을 유지하고 `src/app/en/[[...segments]]`는 영어 홈·글·카테고리·태그를
  정적 생성한다. 영어 홈을 항상 포함하므로 공개 번역이 0개여도 빌드가 된다.
  각 루트 레이아웃은 `SiteLayout`에 언어를 전달하여 HTML `lang`과 해당 언어의 카테고리 내비 데이터를 만든다.
  언어 루트 간 이동은 전체 페이지 이동이며, 언어 안에서는 Next 링크를 사용한다.
  영어 주소는 `/en/posts/<slug>/`이고 `/posts/<slug>/en/`는 정적 안내 + 브라우저 이동으로 유지한다.
  헤더 언어 전환은 현재 글의 원문/번역으로 이동한다. 문구는 항상 언어 이름(`English` / `한국어`)이고,
  한국어 전용 글에서는 영어 홈으로 이동한다. 글 본문 쪽에는 별도 언어 전환 버튼을 두지 않는다.
  영어 글 경로는 공개 원문 slug마다 생성하되, 번역이 없으면 `TranslationUnavailable` 안내와
  원문 링크만 제공하고 noindex로 처리한다. 이 안내는 영어 목록·분류·검색에 집계하지 않는다.
  원문 자체가 없거나 초안으로 제외됐으면 안내 페이지도 만들지 않는다.
  HTTP redirect, middleware, cookies/headers 기반 언어 판별은 쓰지 않는다.
  `global-not-found.tsx`를 위해 `experimental.globalNotFound`를 사용한다. 공통 `404.html`은 클라이언트에서
  주소로 언어를 판별하고, no-JS 상태에서도 영어 홈 링크를 제공한다.
  글 상세는 언어별 key로 목차·라이브 코드 상태를 초기화한다. 목록·분류·검색은 각 언어의 글만 집계한다.
  `getAllPostMeta`, `getCategories`, `getAllTags` 등 접근자는 선택적인 언어 인자를 받으며 기본은 한국어다.
  UI 문구와 카테고리·태그 표시명은 `messages/{ko,en}.json`에서 관리한다.
  `use-intl/core`의 `createTranslator`를 언어별로 생성하여 `getUiTranslator(language)`로 사용한다.
  이 함수는 라이브러리 번역기를 반환하며, 문구 선택/보간/복수형 엔진을 직접 구현하지 않는다.
  정적 라우트에서 언어를 명시하므로 Provider나 요청 설정, 미들웨어는 필요 없다.
  Node 검색 빌드도 `src/lib/taxonomy.mjs`를 통해 같은 카탈로그와 라이브러리를 사용한다.
  `createFormatter`가 UTC 기준 날짜를 처리한다. JSON UI 키는 TypeScript로 검사하고,
  `check:messages`는 모든 카탈로그의 키와 ICU 변수 일치·구문·빈 문구를 검증한다.

**검색**은 서버가 아니라 빌드 타임 JSON 인덱스다:

- `scripts/build-search-index.mjs`가 `predev`/`prebuild`에서 실행되어
  `public/search-index.json`과 `public/search-index.en.json`(해당 언어의 title + description + 본문 plaintext + 태그 표시명)을 쓴다.
  `markdown.ts`의 plaintext 로직과 의도적으로 중복되어 있다 — 스크립트를 가볍게(remark만,
  shiki 없이) 유지하기 위함이다.
- 클라이언트(`src/components/search/useSearch.ts` + `src/lib/search.ts`)는 첫 검색 시
  해당 언어의 인덱스를 lazy fetch하고, 120ms 디바운스 후 부분 문자열 매칭 + 스니펫 하이라이트를 한다.

**방문 분석(GA4)**은 `NEXT_PUBLIC_GA_ID`가 있는 빌드에서만 동작하며, 값은 GitHub Actions 배포 빌드에만 넣는다.
`GoogleAnalytics`(`src/components/analytics/`)를 `SiteLayout`과 `global-not-found.tsx` 두 곳에 넣고, 이벤트 이름과
매개변수는 `src/lib/analytics.ts`에만 적는다. 페이지뷰·스크롤·외부 링크 클릭은 GA4의 향상된 측정이 수집하므로
코드로 보내지 않는다. 직접 보내는 이벤트는 블로그 안 검색(`search`) 하나이고 `useSearchTracking.ts`가 입력이 1초
멈췄을 때 보낸다. 태그 검색과 인덱스를 못 받은 검색은 결과 0건으로 잘못 집계되므로 보내지 않는다.

**공유 썸네일(오픈그래프)**도 빌드 타임에 만든다. `src/app/og/[language]/[file]/route.tsx`가 `next/og`의
`ImageResponse`로 공개 글마다 `/og/<언어>/<slug>.png`(1200×630)와 언어별 기본 카드 `index.png`를 정적 파일로
굳힌다. 한글 글꼴은 `src/fonts/Pretendard-Bold.otf`를 읽으며 빌드 중 네트워크를 쓰지 않는다. 메타데이터는
`src/lib/site.ts`의 `siteMetadata`(레이아웃)와 `postMetadata`(글)가 만들고, `metadataBase`에 배포 주소와
`BASE_PATH`를 넣어 `og:url`·`og:image`를 절대 주소로 낸다. 배포 주소가 바뀌면 `SITE_ORIGIN`만 고친다.

**카테고리**는 수동 설정하지 않는다. 글이 있는 최상위 디렉토리에서 distinct하게 수집하며, 표시 순서는
`posts.ts`의 `CATEGORY_ORDER` 우선 후 한글 정렬이다. 화면에서는 카테고리를 색으로 구분하지 않는다.
이름을 해시해 9색 팔레트에서 고르는 `categoryColor`(`src/lib/categories.ts`)는 오픈그래프 이미지에서만 쓴다.

**카테고리와 태그의 역할 분담**: 카테고리는 카테고리 내비에 나오는 큰 분류(과정 회고는 `루프팩과정`, 개인 견해는 `생각들`)이고,
세부 주제는 프론트매터 `tags`(선택, 문자열 배열)에 적는다. 태그는 카테고리 내비에 넣지 않고
`TagChips`(`src/components/posts/TagChips.tsx`)로 목록 아래 태그 줄·최신 글 카드·글 상세에 밑줄 링크로
보여주며 `/tag/[slug]`로 연결한다. 목록 아래 태그 줄은 `tagsOf(posts)`로 만든다(글 수 내림차순).
최신 글 카드는 `<li>` 안에 카드 링크와 태그 링크를 형제로 둔다(둘 다 링크라 중첩하면 `<a>` 안에 `<a>`가 된다).

**화면 구성**: 헤더 한 줄에 워드마크, 검색, 언어 전환, 테마 전환이 있고 좌측 사이드바는 없다.
데스크톱 카테고리 내비(`SidebarNav`)는 sticky 헤더 바로 아래 별도 줄에 두며, 고정하지 않고 넘치면 줄바꿈한다.
900px 이하에서는 카테고리 줄 대신 햄버거 메뉴와 검색 오버레이를 쓴다. 목록(`PostList`)은 최신 글 1개를 크게 두고
2번째 글부터는 한 줄 목록(데스크톱 `날짜 | 제목 + 설명 | 카테고리` 3열, 글별 태그 없음)으로 잇는다.
홈·카테고리의 목록 머리줄(`h1` + 글 수)은 데스크톱에서 화면에서만 숨기고 태그 페이지에서는 보인다.
글 상세는 가운데 정렬 제목 구역 아래에 본문(최대 720px)과 오른쪽 목차를 둔다. 목차 `aside`는 `article` 바깥
형제이고 subgrid로 배치한다. 창보다 긴 목차는 스크롤바 없이 목차 안에서 따로 스크롤하며,
`Toc.tsx`가 넘칠 때만 `data-overflowing`을 붙여 그때만 `overscroll-behavior: contain`을 건다.

**다크 모드**: 기본은 시스템 설정이고, 헤더의 해·달 전환 버튼(`ThemeToggle.tsx`)으로 고른 값은 `localStorage`의
`theme` 키에 저장되어 시스템 설정보다 우선한다. 화면 테마는 `<html data-theme="light|dark">` 하나로 정해지고
`colors.css`의 `:root[data-theme=…]`가 `color-scheme`을 고정한다. JS가 없으면 `data-theme`이 없어 CSS만으로 시스템
설정을 따르고 버튼은 자리만 남긴 채 숨는다. 저장값이 없으면 `useThemeSync()`가 시스템 설정 변화를 새로고침 없이 따라간다.
첫 페인트 전 스크립트는 `src/lib/theme-script.ts`의 `THEME_SCRIPT`이고, `src/app/theme-head.tsx`의 `ThemeHead`가
세 루트 레이아웃(`SiteLayout`을 쓰는 한국어·영어와 `global-not-found.tsx`)의 `<head>`에 넣는다. 이 스크립트는
컴파일러를 거치지 않고 HTML에 그대로 들어가므로 ES5 문자열로 직접 쓰며, `tests/unit/theme.test.ts`가 실제로 실행해
`resolveTheme`과 판단이 같은지 맞춰 본다. 서버 컴포넌트도 불러오므로 훅이 있는 `theme.ts`와 파일을 나눈다.
색 토큰은 `light-dark(<라이트>, <다크>)`로 적는데, lightningcss가 이를 `--lightningcss-light`·`--lightningcss-dark`
토글 변수로 바꾸므로 토큰 값은 `:root`에서 한 번 정해진다. 하위 요소에 `color-scheme`을 따로 줘도 토큰은 바뀌지
않으니 테마는 `<html data-theme>`으로만 고른다. 테마별 전역 선택자는 `:root[data-theme="dark"]`처럼 `:root`로
한정한다. rehype-pretty-code가 코드 블록 `pre`·`code`에도 `data-theme="github-light github-dark"`를 붙이므로
`[data-theme]`만 쓰면 그 요소까지 잡힌다. JS에서 테마가 필요하면 `src/lib/theme.ts`의 `useTheme()`을 쓴다. 서버
렌더와 hydration 중에는 `light`를 돌려주므로, hydration 직후 이펙트에서는 `readTheme()`으로 `<html>`을 직접 읽는다.
코드 블록은 `markdown.ts`가 토큰마다 `--shiki-light`·`--shiki-dark`를 싣고 `Article.module.css`가 `light-dark()`로
고르며, 다크 주석색만 `colorReplacements`로 `#6a737d`에서 `#8B949E`로 밝힌다. 라이브 코드는 `useTheme()` 값을
Sandpack `theme`으로 넘겨 Provider를 다시 마운트하지 않고 편집기 색만 바꾸고, 다크에서 대비가 부족한 주석·숫자 색은
`LiveCode.module.css`에서 덮는다. giscus는 처음 넣는 스크립트의 `data-theme`을 `readTheme()`으로 정하고, 전환 때는
iframe에 `setConfig`를 `postMessage`한다. 본문 이미지(`figure.md-figure img`)는 다크에서 흰 바탕을 깔고 색은
뒤집지 않는다. 알려진 한계: `theme-color`(`site.ts`의 `siteViewport`)는 시스템 설정별 값만 내므로 버튼으로 고른
테마를 따르지 않는다. 그 값은 `THEME_COLORS`에 두고 `--paper`와 맞춘다.

**서버 vs 클라이언트 경계**: 렌더링/데이터는 서버 사이드, 인터랙션은 `"use client"`
컴포넌트로 격리된다. `ArticleClient.tsx`가 글 상세 페이지의 인터랙션(스크롤 스파이 TOC,
코드블록 복사 버튼)을 담당한다. 여기 두 가지 비자명한 정합성 가드가 있다: prose `<div>`는
`memo`로 감싸 `activeId` 변경 시 `dangerouslySetInnerHTML`이 재적용되지 않게 한다(재적용되면
enhance된 코드 헤더가 지워지고 TOC가 깨짐). 그리고 스크롤 스파이는 heading 노드를 캐시하지
않고 스크롤마다 다시 조회한다(캐시하면 노드가 detach되어 활성 heading 탐지가 깨짐).

## Draft와 배포

- `draft: true` 프론트매터는 **`OMIT_DRAFTS=true`일 때만** 글을 제외한다 — 이 값은 GitHub
  Actions 배포 빌드(`.github/workflows/deploy.yml`)에서*만* 주입된다. 로컬(`dev`/`build`)에서는
  `content/posts`의 draft 글도 그대로 보인다(미리보기용). 필터는 `post-files.mjs`의
  `readPostSources`를 통해 페이지와 검색에 동일하게 적용된다. 번역 초안은 번역만 제외하고
  원문 초안은 원문과 번역 모두 제외한다. (일반 E2E는 `content/posts`가 아니라 별도 고정 픽스처
  `tests/fixtures/posts`를 빌드한다 — 위 "명령어" 섹션 참조.)
  `test:translations`도 같은 고정 픽스처를 사용한다. 일반 E2E와 동일한 `.next`/`out`을
  사용하므로 동시에 실행하지 않는다. 실제 콘텐츠는 배포 빌드와 postbuild 검사가 확인한다.
- 정적 export는 `next/image` 최적화를 못 쓰고(`images.unoptimized: true`), 공개 글이 **0개**면
  사이트 빌드 자체가 실패한다 — non-draft 글을 최소 하나는 유지할 것. 태그도 같다: 공개 글 전체에
  `tags`가 **하나도 없으면** `/tag/[slug]`의 `generateStaticParams`가 빈 배열이 되어
  `missing "generateStaticParams()"` 오류로 빌드가 실패한다.
- 배포 주소는 `https://read0more.github.io/`다. 루트 빌드의 postbuild가 `out/blog/`에 기존 주소 이동 페이지를 만든다.
- 별도 프로젝트 페이지 배포는 빌드 시 `BASE_PATH`(예: `/blog`) 주입이 필요하다. 클라이언트에는
  `NEXT_PUBLIC_BASE_PATH`로 노출되며 **모든 자산/인덱스 fetch 경로 앞에 prefix해야** 한다
  (`useSearch.ts` 참고). 안 하면 GitHub Pages에서 404가 난다. 폴더형 정적 라우팅을 위해
  `trailingSlash: true`.
- 댓글은 giscus, `NEXT_PUBLIC_GISCUS_*` env로 설정한다(`.env.example` 참고). 설정이 없으면
  빌드 실패 대신 플레이스홀더로 폴백한다.

## 품질 게이트 (훅 · CI)

`scripts/verify-static-export.mjs`는 `postbuild`에서 원문·영어 페이지, 영어 홈, 두 검색 인덱스,
legacy 링크, 초안 제외와 미번역 안내 페이지를 확인한다. 한국어 본문을 영어 글로 폴백하지 않는다.
헤더 언어 전환 링크는 배포 빌드(`OMIT_DRAFTS=true`)에서는 없는지, 그 밖의 빌드에서는 있는지 확인한다.
GA4 스크립트는 `NEXT_PUBLIC_GA_ID`를 넣은 빌드에만 있는지 확인하므로, 이 값을 `.env.local`에 두면 로컬 빌드가 실패한다.
숨김 기준은 `src/lib/build-flags.mjs`의 `hideLanguageSwitch` 하나이고 `next.config.ts`와 이 검사가 같이 쓴다.

검증은 3단계로 강제된다:

- **pre-commit** (`.husky/pre-commit`) — `lint-staged`가 staged 파일에 `eslint --fix` +
  `prettier --write`를 돌린다(가벼움).
- **pre-push** (`.husky/pre-push`) — `npm run build`를 돌린다. `next build`가 타입 체크 +
  ESLint + 빌드를 한 번에 수행하므로 이 한 단계가 컴파일·타입·린트·빌드를 모두 검증한다.
- **CI** (`.github/workflows/deploy.yml`) — `lint` · `type-check` · `format:check` · `npm test` · `build` ·
  E2E가 **모두 통과해야만** GitHub Pages에 배포된다(PR에서도 동일 검사 실행, 배포만 생략).

## 금지 사항 (엄수)

- **git hook을 우회하지 말 것.** 훅/검사가 실패하면 `--no-verify`, `HUSKY=0`, 환경변수로
  hook을 끄는 등 **어떤 방식으로도 건너뛰지 않는다**. 실패는 신호다 — 원인을 찾아 고친다.
- **억제 주석으로 오류를 덮지 말 것.** `@ts-ignore`, `@ts-expect-error`, `eslint-disable`
  (`eslint-disable-next-line` 포함), `// prettier-ignore` 등으로 타입/린트/포맷 오류를
  숨기는 것을 **엄금**한다. 타입·린트 에러는 근본 원인을 수정해 해소한다.

## 컨벤션

- import 별칭 `@/*` → `src/*`.
- 컴포넌트 스타일은 CSS Modules(`*.module.css`), 전역 토큰은 `src/styles/tokens/`와
  `src/app/globals.css`에 있다.
- 디자인 규칙: 검정 괘선(`--rule`, `--rule-thick` 3px·`--rule-thin` 1px)과 직각 모서리, 흰 바탕(`--paper`)에
  검정 글자(`--ink`). 다크에서는 순수 검정이 아닌 어두운 바탕(`#111113`)에 밝은 글자·괘선으로 뒤집힌다.
  파랑 `--accent`(`#007aff`, 두 테마 공통)는 선·면·24px 이상 글자에만 쓰고, 그보다 작은 파란 글씨와
  링크는 대비 4.5:1을 넘는 `--accent-text`(라이트 `#0060d0`, 다크 `#5cadff`)를 쓴다. 예전 iOS 토큰(`--label`,
  `--tint`, radius 등)은 새 값을 가리키는 별칭으로만 남아 있으니 새 코드에서는 쓰지 않는다.
  다크 팔레트: 색은 토큰으로만 쓰고 컴포넌트에 직접 적지 않는다. 새 색 토큰은 `colors.css`에
  `light-dark(<라이트>, <다크>)`로 두 값을 함께 정의한다. 다크에서도 글자는 바탕 대비 4.5:1, 24px 이상 글자와
  선은 3:1 이상을 지킨다. 바탕이 토큰 밖에서 정해지는 곳(PhotoSwipe 캡션, Sandpack 편집기 구문 색)만 고정값을 쓴다.
- 글꼴은 IBM Plex Sans KR(`--font-sans`)과 IBM Plex Mono(`--font-mono`)이고 `src/app/fonts.ts`에서
  `next/font/google`로 불러온다. 빌드 때 내려받아 자체 호스팅하므로 런타임 외부 요청은 없지만,
  `next build`에는 Google Fonts 네트워크 접근이 필요하다. IBM Plex Mono에는 한글이 없으니
  한글이 섞이는 날짜 같은 텍스트에는 `--font-sans`와 `tabular-nums`를 쓴다.
- TypeScript는 `strict`. 콘텐츠 파이프라인 공통 타입은 `src/lib/types.ts`.

## 작업 흐름

- 코드 변경(`feat`·`fix`)은 main에 바로 커밋하지 않는다. `issue-creator` 스킬로 이슈를 만들고
  `<type>/<kebab-case>` 브랜치에서 작업한 뒤 `pr-creator` 스킬로 `Closes #번호` PR을 올린다.
- 새 기능에는 실제 글 맥락에서 확인할 수 있는 `draft: true` 데모 글을 함께 넣는다. 배포 빌드에서는
  제외되고 로컬에서만 보인다.
- 글(`content/posts`)·문서 변경은 main에 바로 커밋한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
