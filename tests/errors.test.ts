import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { describeFetchNewsError, UserFacingError } from "@/lib/errors";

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
