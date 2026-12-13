import { describe, expect, it, vi } from "vitest";
import type { NewArticle } from "@/lib/db/schema";
import type { FailedFeed } from "@/lib/feeds";
import { fetchNews, type NewsRepo } from "@/lib/news-service";
import type { FeedItem, FeedSource } from "@/lib/types";

const NOW = new Date("2026-12-12T00:00:00Z");
const HOUR = 60 * 60 * 1000;
const DEFAULT_CATEGORY_ID = "cat-etc";

function item(url: string, hoursAgo = 1, source: FeedSource = "techcrunch"): FeedItem {
  return {
    url,
    source,
    title: `title of ${url}`,
    content: `content of ${url}`,
    summary: `summary of ${url}`,
    publishedAt: new Date(NOW.getTime() - hoursAgo * HOUR),
  };
}

function fakeRepo(existing: string[] = []) {
  const urls = new Set(existing);
  const inserted: NewArticle[] = [];
  const repo: NewsRepo = {
    deleteExpired: vi.fn(async () => 3),
    existingUrls: async (list) => new Set(list.filter((u) => urls.has(u))),
    defaultCategoryId: async () => DEFAULT_CATEGORY_ID,
    insertArticles: async (rows) => {
      const fresh = rows.filter((r) => !urls.has(r.url));
      for (const r of fresh) urls.add(r.url);
      inserted.push(...fresh);
      return fresh.length;
    },
  };
  return { repo, inserted };
}

const feeds = (items: FeedItem[], failedFeeds: FailedFeed[] = []) => async () => ({ items, failedFeeds });

describe("fetchNews", () => {
  it("stores only articles published in the last 24 hours", async () => {
    const { repo, inserted } = fakeRepo();
    const result = await fetchNews({ repo, fetchFeeds: feeds([item("a", 1), item("b", 23.9), item("c", 25)]) }, NOW);
    expect(inserted.map((r) => r.url)).toEqual(["a", "b"]);
    expect(result.added).toBe(2);
  });

  it("skips URLs that are already stored", async () => {
    const { repo, inserted } = fakeRepo(["old"]);
    const result = await fetchNews({ repo, fetchFeeds: feeds([item("old"), item("new1"), item("new2")]) }, NOW);
    expect(inserted.map((r) => r.url)).toEqual(["new1", "new2"]);
    expect(result).toMatchObject({ added: 2, skipped: 1 });
  });

  it("inserts a URL only once when it appears twice in the feeds", async () => {
    const { repo, inserted } = fakeRepo();
    await fetchNews({ repo, fetchFeeds: feeds([item("dup"), item("dup", 2, "theverge")]) }, NOW);
    expect(inserted.map((r) => r.url)).toEqual(["dup"]);
  });

  it("fills Korean fields with placeholders and the default category", async () => {
    const { repo, inserted } = fakeRepo();
    await fetchNews({ repo, fetchFeeds: feeds([item("a")]) }, NOW);
    expect(inserted[0]).toMatchObject({
      url: "a",
      source: "techcrunch",
      originalTitle: "title of a",
      originalContent: "content of a",
      titleKo: "title of a",
      summaryKo: ["summary of a"],
      categoryId: DEFAULT_CATEGORY_ID,
    });
  });

  it("deletes articles older than 90 days first", async () => {
    const { repo } = fakeRepo();
    const result = await fetchNews({ repo, fetchFeeds: feeds([]) }, NOW);
    expect(repo.deleteExpired).toHaveBeenCalledWith(new Date(NOW.getTime() - 90 * 24 * HOUR));
    expect(result.deleted).toBe(3);
  });

  it("continues when one feed fails", async () => {
    const { repo } = fakeRepo();
    const failed: FailedFeed = { source: "theverge", reason: "10초 안에 응답이 없습니다" };
    const result = await fetchNews({ repo, fetchFeeds: feeds([item("a")], [failed]) }, NOW);
    expect(result).toMatchObject({ added: 1, failedFeeds: [failed] });
  });
});
