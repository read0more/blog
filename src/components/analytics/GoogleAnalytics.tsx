import Script from "next/script";
import { GA_ID } from "@/lib/analytics";

/**
 * GA4 gtag. 루트 레이아웃(SiteLayout·global-not-found)의 <body> 에 넣는다.
 * 페이지 이동·스크롤·외부 링크 클릭은 GA4 의 "향상된 측정"이 수집하므로 따로 보내지 않는다.
 */
export function GoogleAnalytics() {
  if (!GA_ID) return null;
  return (
    <>
      <Script id="ga-init">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
    </>
  );
}
