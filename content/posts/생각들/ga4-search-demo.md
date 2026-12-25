---
title: "결과가 없는 검색어는 어디에 남을까요?"
date: "2026-12-25T00:00:00.000Z"
description: "검색창에 친 단어가 GA4로 언제, 어떤 값으로 가는지 개발자 도구에서 확인합니다."
category: "생각들"
tags: ["Next.js"]
draft: true
---

개발 서버를 `NEXT_PUBLIC_GA_ID=G-TEST`로 띄우고 위 검색창에 `Next.js`를 입력해 보세요. 입력을 멈추고 1초가 지난 뒤 개발자 도구 콘솔에서 `dataLayer`를 보면 `search` 이벤트가 하나 있습니다. `search_term`은 검색어, `results_count`는 찾은 글 수입니다.

글에 없는 단어를 치면 `results_count`가 0으로 남습니다. 저는 이 값이 0인 검색어를 모아 다음 글감을 고르려고 합니다.

`#Next.js`처럼 태그를 찾을 때는 이벤트가 늘지 않습니다. 태그 검색은 글을 찾지 않아서 결과 수가 늘 0이기 때문입니다.
