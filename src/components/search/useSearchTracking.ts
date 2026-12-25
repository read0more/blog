"use client";

import { useEffect } from "react";
import { trackSearch } from "@/lib/analytics";
import { isTagQuery } from "@/lib/search";

/** 이 시간 동안 검색어가 그대로면 다 친 것으로 본다. */
const SETTLE_MS = 1000;

/**
 * 다 친 글 검색어를 GA4 로 보낸다. 태그 검색("#")은 글 결과가 늘 0건이라 뺀다.
 * ponytail: 1초 안에 결과를 누르거나 지우면 보내지 않는다. 결과 클릭까지 봐야 하면 별도 이벤트를 둔다.
 */
export function useSearchTracking(term: string, resultsCount: number) {
  useEffect(() => {
    if (!term || isTagQuery(term)) return;
    const timer = setTimeout(() => trackSearch(term, resultsCount), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [term, resultsCount]);
}
