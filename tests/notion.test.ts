import { describe, expect, it, vi } from "vitest";
import { UserFacingError } from "@/lib/errors";
import { parseCreatePageResult } from "@/lib/notion/mcp-client";
import { buildCreatePageArgs, type NotionArticle } from "@/lib/notion/page-args";
import { saveArticleToNotion, type NotionSaveRepo } from "@/lib/notion/save";

const PARENT = { database_id: "db-1" };

const ARTICLE: NotionArticle = {
  titleKo: "새 모델 공개",
  summaryKo: ["첫째 줄", "둘째 줄", "셋째 줄"],
  url: "https://example.com/a",
  source: "theverge",
  publishedAt: new Date("2026-12-10T03:00:00Z"),
};

type Props = Record<string, Record<string, unknown>>;

describe("buildCreatePageArgs", () => {
  it("maps an article to the Notion database properties", () => {
    const args = buildCreatePageArgs(ARTICLE, "LLM·모델", PARENT);
    const props = args.properties as Props;
    expect(args.parent).toEqual(PARENT);
    expect(props.제목).toEqual({ title: [{ type: "text", text: { content: "새 모델 공개" } }] });
    expect(props.요약).toEqual({ rich_text: [{ type: "text", text: { content: "첫째 줄\n둘째 줄\n셋째 줄" } }] });
    expect(props.카테고리).toEqual({ select: { name: "LLM·모델" } });
    expect(props.출처).toEqual({ select: { name: "The Verge" } });
    expect(props["원문 링크"]).toEqual({ url: "https://example.com/a" });
    expect(props.발행일).toEqual({ date: { start: "2026-12-10" } });
    expect(args.children).toHaveLength(3);
  });

  it("uses the Korean date for the published date", () => {
    // UTC 12/10 16:00 = 한국 12/11 01:00
    const args = buildCreatePageArgs({ ...ARTICLE, publishedAt: new Date("2026-12-10T16:00:00Z") }, "기타", PARENT);
    expect((args.properties as Props).발행일).toEqual({ date: { start: "2026-12-11" } });
  });
});

function fakeRepo(notionPageId: string | null = null) {
  const repo: NotionSaveRepo = {
    findArticle: async (id) => (id === "a1" ? { ...ARTICLE, notionPageId, categoryName: "연구" } : null),
    markSaved: vi.fn(async () => {}),
  };
  return repo;
}

describe("saveArticleToNotion", () => {
  it("does not call MCP twice", async () => {
    const repo = fakeRepo("page-existing");
    const callCreatePage = vi.fn(async () => ({ id: "page-new" }));
    const result = await saveArticleToNotion("a1", { repo, callCreatePage, parent: PARENT });
    expect(result).toEqual({ notionPageId: "page-existing", alreadySaved: true });
    expect(callCreatePage).not.toHaveBeenCalled();
    expect(repo.markSaved).not.toHaveBeenCalled();
  });

  it("creates one page and records its id", async () => {
    const repo = fakeRepo();
    const callCreatePage = vi.fn(async () => ({ id: "page-new" }));
    const now = new Date("2026-12-13T00:00:00Z");
    const result = await saveArticleToNotion("a1", { repo, callCreatePage, parent: PARENT }, now);
    expect(result).toEqual({ notionPageId: "page-new", alreadySaved: false });
    expect(callCreatePage).toHaveBeenCalledTimes(1);
    expect(callCreatePage).toHaveBeenCalledWith(buildCreatePageArgs(ARTICLE, "연구", PARENT));
    expect(repo.markSaved).toHaveBeenCalledWith("a1", "page-new", now);
  });

  it("leaves the database unchanged when the MCP call fails", async () => {
    const repo = fakeRepo();
    const callCreatePage = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(saveArticleToNotion("a1", { repo, callCreatePage, parent: PARENT })).rejects.toThrow("boom");
    expect(repo.markSaved).not.toHaveBeenCalled();
  });

  it("rejects an unknown article", async () => {
    const callCreatePage = vi.fn(async () => ({ id: "page-new" }));
    await expect(
      saveArticleToNotion("missing", { repo: fakeRepo(), callCreatePage, parent: PARENT }),
    ).rejects.toBeInstanceOf(UserFacingError);
    expect(callCreatePage).not.toHaveBeenCalled();
  });
});

const textResult = (text: string, isError = false) => ({ isError, content: [{ type: "text", text }] });

describe("parseCreatePageResult", () => {
  it("returns the created page id", () => {
    expect(parseCreatePageResult(textResult(JSON.stringify({ object: "page", id: "p1" })))).toEqual({ id: "p1" });
  });

  it("rejects an MCP isError result", () => {
    expect(() => parseCreatePageResult(textResult("bad args", true))).toThrow("bad args");
  });

  it("turns a Notion API error into a user-facing message", () => {
    const body = JSON.stringify({ status: 404, object: "error", code: "object_not_found", message: "Could not find" });
    expect(() => parseCreatePageResult(textResult(body))).toThrow(UserFacingError);
    expect(() => parseCreatePageResult(textResult(body))).toThrow("NOTION_DATABASE_ID");
  });
});
