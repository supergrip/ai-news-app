"use server";

import { auth } from "@clerk/nextjs/server";
import { refresh } from "next/cache";
import { describeFetchNewsError } from "@/lib/errors";
import { newsRepo } from "@/lib/news-repo";
import { fetchNews, type FetchNewsResult } from "@/lib/news-service";

// 프로덕션에서는 Server Action이 던진 오류 메시지가 클라이언트에 가려지므로 이유를 값으로 돌려준다.
export type FetchNewsActionResult = ({ ok: true } & FetchNewsResult) | { ok: false; reason: string };

export async function fetchNewsAction(): Promise<FetchNewsActionResult> {
  await auth.protect();
  try {
    const result = await fetchNews({ repo: newsRepo });
    // 대시보드의 카드·칩 개수를 새 데이터로 다시 그린다.
    refresh();
    return { ok: true, ...result };
  } catch (error) {
    console.error("[news] 뉴스 가져오기 실패:", error);
    return { ok: false, reason: describeFetchNewsError(error) };
  }
}
