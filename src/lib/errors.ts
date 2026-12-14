import { NeonDbError } from "@neondatabase/serverless";
import { DrizzleQueryError } from "drizzle-orm";

/** 메시지를 그대로 화면에 보여줘도 되는 오류. 메시지는 한국어로 쓴다. */
export class UserFacingError extends Error {}

function describeError(error: unknown, fallback: string): string {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof DrizzleQueryError || error instanceof NeonDbError) {
    return "데이터베이스 요청이 실패했습니다. .env.local의 DATABASE_URL과 Neon 상태를 확인하세요.";
  }
  return fallback;
}

/** 뉴스 가져오기 전체를 멈춘 오류를 화면에 보여줄 이유로 바꾼다. */
export function describeFetchNewsError(error: unknown): string {
  return describeError(error, "알 수 없는 오류가 발생했습니다. 터미널의 서버 로그를 확인하세요.");
}

/** 노션 저장을 실패하게 한 오류를 화면에 보여줄 이유로 바꾼다. */
export function describeNotionSaveError(error: unknown): string {
  return describeError(error, "노션 저장에 실패했습니다. 터미널의 서버 로그를 확인하세요.");
}

/** 기사 삭제를 실패하게 한 오류를 화면에 보여줄 이유로 바꾼다. */
export function describeDeleteArticleError(error: unknown): string {
  return describeError(error, "기사 삭제에 실패했습니다. 터미널의 서버 로그를 확인하세요.");
}
