import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEEDS, FeedHttpError, fetchAllFeeds, parseFeed } from "@/lib/feeds";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const techcrunchXml = fixture("techcrunch.xml");
const thevergeXml = fixture("theverge.xml");

const NOW = new Date("2026-12-12T00:00:00Z");

describe("parseFeed (TechCrunch RSS)", () => {
  it("skips items without a link and tags the source", async () => {
    const items = await parseFeed(techcrunchXml, "techcrunch", NOW);
    expect(items.map((i) => i.url)).toEqual([
      "https://techcrunch.com/2026/12/11/openai-launches-a-new-model/",
      "https://techcrunch.com/2026/12/11/startup-raises/",
    ]);
    expect(items.every((i) => i.source === "techcrunch")).toBe(true);
  });

  it("uses content:encoded as plain-text content and description as summary", async () => {
    const [item] = await parseFeed(techcrunchXml, "techcrunch", NOW);
    expect(item.title).toBe("OpenAI launches a new model");
    expect(item.content).toBe("OpenAI’s latest model is faster & cheaper. The full article body goes here.");
    expect(item.summary).toBe("OpenAI’s latest model is faster & cheaper.");
    expect(item.publishedAt.toISOString()).toBe("2026-12-11T15:30:00.000Z");
  });

  it("falls back to now when pubDate is missing", async () => {
    const items = await parseFeed(techcrunchXml, "techcrunch", NOW);
    expect(items[1].publishedAt).toEqual(NOW);
  });
});

describe("parseFeed (The Verge Atom)", () => {
  it("reads Atom content and summary without HTML", async () => {
    const items = await parseFeed(thevergeXml, "theverge", NOW);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      url: "https://www.theverge.com/news/1/google-gemini-cars",
      source: "theverge",
      title: "Google brings Gemini to cars",
      content: "Google said on Thursday that Gemini & friends will ship in cars.",
      summary: "Gemini is coming to your dashboard.",
    });
    expect(items[0].publishedAt.toISOString()).toBe("2026-12-11T22:00:00.000Z");
    for (const item of items) expect(item.content).not.toContain("<");
  });

  it("uses the start of the content as summary when there is none", async () => {
    const items = await parseFeed(thevergeXml, "theverge", NOW);
    expect(items[1].summary).toBe("Meta is testing a new assistant.");
  });
});

describe("fetchAllFeeds", () => {
  const xmlBySource = { techcrunch: techcrunchXml, theverge: thevergeXml };

  it("fetches every feed", async () => {
    const result = await fetchAllFeeds(async (url) => {
      const feed = FEEDS.find((f) => f.url === url)!;
      return xmlBySource[feed.source];
    });
    expect(result.failedFeeds).toEqual([]);
    expect(result.items).toHaveLength(4);
  });

  it("continues when one feed fails", async () => {
    const theverge = FEEDS.find((f) => f.source === "theverge")!;
    const result = await fetchAllFeeds(async (url) => {
      if (url === theverge.url) throw new Error("timeout");
      return techcrunchXml;
    });
    expect(result.failedFeeds.map((f) => f.source)).toEqual(["theverge"]);
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items.every((i) => i.source === "techcrunch")).toBe(true);
  });

  it("reports why each feed failed", async () => {
    const [techcrunch, theverge] = FEEDS;
    const result = await fetchAllFeeds(async (url) => {
      if (url === techcrunch.url) throw new FeedHttpError(503);
      if (url === theverge.url) throw new DOMException("signal timed out", "TimeoutError");
      return "";
    });
    expect(result.failedFeeds).toEqual([
      { source: "techcrunch", reason: "서버가 HTTP 503 오류로 응답했습니다" },
      { source: "theverge", reason: "10초 안에 응답이 없습니다" },
    ]);
  });

  it("reports network and parse failures", async () => {
    const [techcrunch] = FEEDS;
    const result = await fetchAllFeeds(async (url) => {
      if (url === techcrunch.url) throw new TypeError("fetch failed");
      return "<html>not a feed";
    });
    expect(result.failedFeeds).toEqual([
      { source: "techcrunch", reason: "네트워크에 연결하지 못했습니다" },
      { source: "theverge", reason: "RSS 형식을 읽지 못했습니다" },
    ]);
  });
});
