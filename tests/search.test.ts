import { describe, expect, it } from "vitest";
import { MAX_QUERY_LENGTH, dashboardHref, likePatterns, parseQuery } from "@/lib/search";

describe("parseQuery", () => {
  it("trims and collapses whitespace", () => {
    expect(parseQuery("  오픈AI   모델 ")).toBe("오픈AI 모델");
  });

  it("returns null for empty or non-string values", () => {
    expect(parseQuery("   ")).toBeNull();
    expect(parseQuery(undefined)).toBeNull();
    expect(parseQuery(["a", "b"])).toBeNull();
  });

  it("cuts queries longer than the limit", () => {
    expect(parseQuery("a".repeat(MAX_QUERY_LENGTH + 10))).toHaveLength(MAX_QUERY_LENGTH);
  });
});

describe("likePatterns", () => {
  it("makes one substring pattern per word", () => {
    expect(likePatterns("오픈AI 모델")).toEqual(["%오픈AI%", "%모델%"]);
  });

  it("escapes LIKE wildcards and backslashes", () => {
    expect(likePatterns("50%_off a\\b")).toEqual(["%50\\%\\_off%", "%a\\\\b%"]);
  });
});

describe("dashboardHref", () => {
  it("returns the base path without params", () => {
    expect(dashboardHref("/dashboard", {})).toBe("/dashboard");
  });

  it("encodes category and query together", () => {
    expect(dashboardHref("/dashboard", { category: "c1", q: "AI 칩" })).toBe(
      "/dashboard?category=c1&q=AI+%EC%B9%A9",
    );
  });
});
