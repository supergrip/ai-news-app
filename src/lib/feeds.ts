import Parser from "rss-parser";
import { stripHtml, truncate } from "./text";
import type { FeedItem, FeedSource } from "./types";

export const FEEDS: { source: FeedSource; url: string }[] = [
  { source: "techcrunch", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { source: "theverge", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
];

const FEED_TIMEOUT_MS = 10_000;
const MAX_CONTENT_LENGTH = 8000;
const MAX_SUMMARY_LENGTH = 300;

// RSS의 content:encoded는 rss-parser 기본 필드라 따로 등록하지 않아도 채워진다.
const parser = new Parser<Record<string, unknown>, { "content:encoded"?: string }>();

export async function parseFeed(xml: string, source: FeedSource, now = new Date()): Promise<FeedItem[]> {
  const feed = await parser.parseString(xml);
  const items: FeedItem[] = [];

  for (const entry of feed.items) {
    const url = entry.link?.trim();
    if (!url) continue;

    // RSS: content:encoded가 본문, description(content)이 요약. Atom: content가 본문, summary가 요약.
    const body = entry["content:encoded"] ?? entry.content ?? entry.contentSnippet ?? "";
    const content = stripHtml(body);
    const rawSummary = entry.summary ?? (entry["content:encoded"] ? entry.content : undefined);
    const summary = stripHtml(rawSummary ?? "") || content;

    const published = entry.isoDate ? new Date(entry.isoDate) : null;

    items.push({
      url,
      source,
      title: stripHtml(entry.title ?? "") || url,
      content: content.slice(0, MAX_CONTENT_LENGTH),
      summary: truncate(summary, MAX_SUMMARY_LENGTH),
      publishedAt: published && !Number.isNaN(published.getTime()) ? published : now,
    });
  }
  return items;
}

export interface FailedFeed {
  source: FeedSource;
  /** 화면에 보여줄 한국어 이유 */
  reason: string;
}

export class FeedHttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

class FeedParseError extends Error {}

/** 피드 수집 오류를 화면에 보여줄 이유로 바꾼다. */
export function describeFeedError(error: unknown): string {
  // AbortSignal.timeout은 name이 TimeoutError인 DOMException을 던진다.
  if (error instanceof Error && error.name === "TimeoutError") {
    return `${FEED_TIMEOUT_MS / 1000}초 안에 응답이 없습니다`;
  }
  if (error instanceof FeedHttpError) return `서버가 HTTP ${error.status} 오류로 응답했습니다`;
  if (error instanceof FeedParseError) return "RSS 형식을 읽지 못했습니다";
  // fetch는 DNS·연결 실패를 TypeError로 던진다.
  if (error instanceof TypeError) return "네트워크에 연결하지 못했습니다";
  return "알 수 없는 오류가 발생했습니다";
}

async function defaultFetcher(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "ai-news-collector/0.1 (+local)" },
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  });
  if (!res.ok) throw new FeedHttpError(res.status);
  return res.text();
}

/** 모든 피드를 병렬로 가져온다. 실패한 피드는 건너뛰고 failedFeeds로 이유와 함께 보고한다. */
export async function fetchAllFeeds(
  fetcher: (url: string) => Promise<string> = defaultFetcher,
): Promise<{ items: FeedItem[]; failedFeeds: FailedFeed[] }> {
  const results = await Promise.allSettled(
    FEEDS.map(async ({ source, url }) => {
      const xml = await fetcher(url);
      try {
        return await parseFeed(xml, source);
      } catch (error) {
        throw new FeedParseError("RSS 파싱 실패", { cause: error });
      }
    }),
  );

  const items: FeedItem[] = [];
  const failedFeeds: FailedFeed[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      console.error(`[feeds] ${FEEDS[i].source} 수집 실패:`, result.reason);
      failedFeeds.push({ source: FEEDS[i].source, reason: describeFeedError(result.reason) });
    }
  });
  return { items, failedFeeds };
}
