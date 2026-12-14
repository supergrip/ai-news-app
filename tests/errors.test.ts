import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { describeDeleteArticleError, describeFetchNewsError, UserFacingError } from "@/lib/errors";

describe("describeFetchNewsError", () => {
  it("shows a user-facing message as is", () => {
    expect(describeFetchNewsError(new UserFacingError("기본 카테고리가 없습니다."))).toBe("기본 카테고리가 없습니다.");
  });

  it("explains database failures", () => {
    const error = new DrizzleQueryError("select 1", [], new Error("fetch failed"));
    expect(describeFetchNewsError(error)).toContain("DATABASE_URL");
  });

  it("does not leak unknown error messages", () => {
    expect(describeFetchNewsError(new Error("secret internals"))).not.toContain("secret");
  });
});

describe("describeDeleteArticleError", () => {
  it("falls back to a delete-specific message", () => {
    expect(describeDeleteArticleError(new Error("secret internals"))).toBe(
      "기사 삭제에 실패했습니다. 터미널의 서버 로그를 확인하세요.",
    );
  });
});
