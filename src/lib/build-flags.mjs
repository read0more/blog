// 배포 빌드(OMIT_DRAFTS=true)에서는 헤더 언어 전환을 숨긴다. 로컬·E2E에서는 보인다.
// 렌더링(next.config.ts)과 postbuild 검사(scripts/verify-static-export.mjs)가 이 값 하나를 같이 쓴다.
export const hideLanguageSwitch = process.env.OMIT_DRAFTS === "true";
