import { Fragment, useId } from "react";
import Link from "next/link";
import type { PostMeta, PostLanguage } from "@/lib/types";
import { sitePath, getUiTranslator } from "@/lib/i18n";
import { categoryLabel } from "@/lib/taxonomy.mjs";
import { formatDate } from "@/lib/format";
import { TagChips } from "./TagChips";
import { PostElementTransition } from "./PostElementTransition";
import styles from "./PostList.module.css";

interface PostListProps {
  language?: PostLanguage;
  title: string;
  subtitle: string;
  posts: PostMeta[];
  /** 목록 아래 태그 줄에 보여줄 태그(없으면 줄 자체를 그리지 않는다). */
  tags?: string[];
  activeTag?: string;
}

type ItemProps = { post: PostMeta; language: PostLanguage };

/** 카테고리 표시(여러 개면 가운뎃점으로 잇는다). 색은 감싸는 줄에서 물려받는다. */
function Categories({ post, language }: ItemProps) {
  return post.categories.map((c, i) => (
    <Fragment key={c}>
      {i > 0 && <span aria-hidden="true">·</span>}
      <PostElementTransition
        slug={post.slug}
        language={language}
        element="category"
        category={c}
      >
        <span>{categoryLabel(c, language)}</span>
      </PostElementTransition>
    </Fragment>
  ));
}

function PostDate({ post, language }: ItemProps) {
  return (
    <PostElementTransition slug={post.slug} language={language} element="date">
      <time className={styles.date} dateTime={post.date}>
        {formatDate(post.date, language)}
      </time>
    </PostElementTransition>
  );
}

function PostTitle({
  post,
  language,
  className,
}: ItemProps & { className: string }) {
  return (
    <PostElementTransition slug={post.slug} language={language} element="title">
      <h2 className={className}>{post.title}</h2>
    </PostElementTransition>
  );
}

/**
 * 최신 글 카드. 태그도 링크라 카드 링크 안에 넣으면 <a> 가 중첩되므로
 * 카드 링크의 형제로 둔다.
 */
function Card({ post, language, kicker }: ItemProps & { kicker: string }) {
  return (
    <li>
      <Link
        href={sitePath(language, `/posts/${post.slug}`)}
        className={styles.cardLink}
        data-testid={`post-card-${post.slug}`}
      >
        <div className={styles.kicker}>
          <Categories post={post} language={language} />
          <span aria-hidden="true">·</span>
          <span>{kicker}</span>
        </div>
        <PostTitle
          post={post}
          language={language}
          className={styles.leadTitle}
        />
        <p className={styles.leadDesc}>{post.description}</p>
        <PostDate post={post} language={language} />
      </Link>
      <TagChips
        tags={post.tags}
        language={language}
        className={styles.cardTags}
      />
    </li>
  );
}

/**
 * 2번째 글부터의 한 줄 목록 행. 행 전체가 링크 하나이고 글별 태그는 넣지 않는다.
 * 데스크톱은 `날짜 | 제목 + 설명 | 카테고리` 3열, 900px 이하는 `날짜 · 카테고리` 줄 아래 제목·설명을 쌓는다.
 */
function Row({ post, language }: ItemProps) {
  return (
    <li>
      <Link
        href={sitePath(language, `/posts/${post.slug}`)}
        className={styles.row}
        data-testid={`post-card-${post.slug}`}
      >
        <PostDate post={post} language={language} />
        <PostTitle
          post={post}
          language={language}
          className={styles.rowTitle}
        />
        <p className={styles.rowDesc}>{post.description}</p>
        <div className={styles.rowCategory}>
          {/* 900px 이하에서 날짜와 카테고리 사이 구분점 */}
          <span className={styles.rowSep} aria-hidden="true">
            ·
          </span>
          <Categories post={post} language={language} />
        </div>
      </Link>
    </li>
  );
}

/**
 * 홈/카테고리/태그 공용 글 목록.
 * 작은 머리줄(제목 + 부제) 아래에 최신 글 1개, 2번째 글부터의 한 줄 목록, 태그 줄을
 * 차례로 놓고 있는 구역만 그린다.
 * 홈·카테고리의 머리줄은 데스크톱에서 카테고리 줄과 내용이 겹쳐 화면에서만 숨기고 h1 은 남긴다.
 * 태그 페이지는 카테고리 줄에 현재 태그가 없으므로 머리줄을 그대로 보인다.
 */
export function PostList({
  language = "ko",
  title,
  subtitle,
  posts,
  tags = [],
  activeTag,
}: PostListProps) {
  const t = getUiTranslator(language);
  // 태그 줄의 이름을 보이는 라벨에 연결한다.
  const id = useId();
  const [lead, ...others] = posts;

  return (
    <div data-testid="post-list">
      <div
        className={`${styles.header} ${activeTag ? "" : styles.desktopHidden}`}
      >
        <h1 className={styles.title} data-testid="list-title">
          {title}
        </h1>
        <div className={styles.subtitle} data-testid="list-subtitle">
          {subtitle}
        </div>
      </div>

      {posts.length === 0 && <p data-testid="posts-empty">{t("emptyPosts")}</p>}

      {lead && (
        <ul className={styles.leadList}>
          <Card post={lead} language={language} kicker={t("latestPost")} />
        </ul>
      )}

      {others.length > 0 && (
        <ol className={styles.list}>
          {others.map((p) => (
            <Row key={p.slug} post={p} language={language} />
          ))}
        </ol>
      )}

      {tags.length > 0 && (
        <div
          className={styles.tagFooter}
          role="group"
          aria-labelledby={`${id}-tags`}
        >
          <span id={`${id}-tags`} className={styles.label}>
            {t("tags")}
          </span>
          <TagChips
            language={language}
            tags={tags}
            activeTag={activeTag}
            className={styles.footerTags}
          />
        </div>
      )}
    </div>
  );
}
