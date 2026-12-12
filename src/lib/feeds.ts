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

async function defaultFetcher(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "ai-news-collector/0.1 (+local)" },
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} 응답 ${res.status}`);
  return res.text();
}

/** 모든 피드를 병렬로 가져온다. 실패한 피드는 건너뛰고 failedSources로 보고한다. */
export async function fetchAllFeeds(
  fetcher: (url: string) => Promise<string> = defaultFetcher,
): Promise<{ items: FeedItem[]; failedSources: FeedSource[] }> {
  const results = await Promise.allSettled(
    FEEDS.map(async ({ source, url }) => parseFeed(await fetcher(url), source)),
  );

  const items: FeedItem[] = [];
  const failedSources: FeedSource[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      console.error(`[feeds] ${FEEDS[i].source} 수집 실패:`, result.reason);
      failedSources.push(FEEDS[i].source);
    }
  });
  return { items, failedSources };
}
