import type { NewArticle } from "./db/schema";
import { fetchAllFeeds } from "./feeds";
import type { FeedItem, FeedSource } from "./types";

export const RETENTION_DAYS = 90;
export const FETCH_WINDOW_HOURS = 24;

const HOUR_MS = 60 * 60 * 1000;

export interface NewsRepo {
  /** before보다 오래됐고 노션에 저장되지 않은 기사를 지우고 지운 수를 돌려준다. */
  deleteExpired(before: Date): Promise<number>;
  existingUrls(urls: string[]): Promise<Set<string>>;
  defaultCategoryId(): Promise<string>;
  /** 이미 있는 URL은 건너뛰고 실제로 추가한 수를 돌려준다. */
  insertArticles(rows: NewArticle[]): Promise<number>;
}

export interface NewsDeps {
  fetchFeeds: typeof fetchAllFeeds;
  repo: NewsRepo;
}

export interface FetchNewsResult {
  added: number;
  /** 이미 저장돼 있어 건너뛴 기사 수 */
  skipped: number;
  failedSources: FeedSource[];
  deleted: number;
}

/** 정리 → 수집 → 24시간 필터 → URL 중복 제외 → 저장. Claude 분석은 아직 하지 않는다. */
export async function fetchNews(
  deps: Pick<NewsDeps, "repo"> & Partial<NewsDeps>,
  now = new Date(),
): Promise<FetchNewsResult> {
  const { repo, fetchFeeds = fetchAllFeeds } = deps;

  const deleted = await repo.deleteExpired(new Date(now.getTime() - RETENTION_DAYS * 24 * HOUR_MS));

  const { items, failedSources } = await fetchFeeds();

  const since = now.getTime() - FETCH_WINDOW_HOURS * HOUR_MS;
  const recent = new Map<string, FeedItem>();
  for (const item of items) {
    if (item.publishedAt.getTime() >= since && !recent.has(item.url)) recent.set(item.url, item);
  }

  const existing = recent.size > 0 ? await repo.existingUrls([...recent.keys()]) : new Set<string>();
  const fresh = [...recent.values()].filter((item) => !existing.has(item.url));

  let added = 0;
  if (fresh.length > 0) {
    const categoryId = await repo.defaultCategoryId();
    // Claude 분석 전까지 한국어 필드는 원문 제목·RSS 요약으로 채우고 카테고리는 기본(기타)으로 둔다.
    added = await repo.insertArticles(
      fresh.map((item) => ({
        url: item.url,
        source: item.source,
        originalTitle: item.title,
        originalContent: item.content,
        publishedAt: item.publishedAt,
        titleKo: item.title,
        summaryKo: [item.summary],
        categoryId,
      })),
    );
  }

  return { added, skipped: existing.size, failedSources, deleted };
}
