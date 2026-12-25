/** GA4 측정 ID(빌드타임 env). 배포 빌드에만 넣는다. 없으면 스크립트도 이벤트도 없다. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

declare global {
  interface Window {
    /** GoogleAnalytics 컴포넌트가 정의한다. 측정 ID가 없는 빌드에는 없다. */
    gtag?: (...args: unknown[]) => void;
  }
}

/** 블로그 안 검색. 이벤트 이름과 search_term 은 GA4 권장 이벤트 규격이다. */
export function trackSearch(term: string, resultsCount: number) {
  window.gtag?.("event", "search", {
    search_term: term,
    results_count: resultsCount,
  });
}
