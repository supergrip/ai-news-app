import { SOURCE_LABELS, type FeedSource } from "../types";

export interface NotionArticle {
  titleKo: string;
  summaryKo: string[];
  url: string;
  source: FeedSource;
  publishedAt: Date;
}

// 노션 rich_text 하나에 담을 수 있는 최대 글자 수
const RICH_TEXT_LIMIT = 2000;

// 카드의 MM/DD와 같은 날이 되도록 한국 날짜로 만든다(en-CA는 YYYY-MM-DD).
const seoulDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const text = (content: string) => [{ type: "text", text: { content: content.slice(0, RICH_TEXT_LIMIT) } }];

/** 노션 MCP 서버의 페이지 생성 도구(API-post-page)에 넘길 인자. 속성 이름은 노션 DB 열 이름과 같아야 한다. */
export function buildCreatePageArgs(
  article: NotionArticle,
  categoryName: string,
  parent: Record<string, string>,
): Record<string, unknown> {
  return {
    parent,
    properties: {
      제목: { title: text(article.titleKo) },
      요약: { rich_text: text(article.summaryKo.join("\n")) },
      카테고리: { select: { name: categoryName } },
      출처: { select: { name: SOURCE_LABELS[article.source] } },
      "원문 링크": { url: article.url },
      발행일: { date: { start: seoulDate.format(article.publishedAt) } },
    },
    children: article.summaryKo.map((line) => ({
      type: "bulleted_list_item",
      bulleted_list_item: { rich_text: text(line) },
    })),
  };
}
