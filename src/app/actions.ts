"use server";

import { auth } from "@clerk/nextjs/server";
import { refresh } from "next/cache";
import { describeDeleteArticleError, describeFetchNewsError, describeNotionSaveError } from "@/lib/errors";
import { deleteArticle, newsRepo } from "@/lib/news-repo";
import { fetchNews, type FetchNewsResult } from "@/lib/news-service";
import { callCreatePage, notionParent } from "@/lib/notion/mcp-client";
import { notionSaveRepo } from "@/lib/notion/repo";
import { saveArticleToNotion } from "@/lib/notion/save";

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

export type SaveToNotionActionResult = { ok: true } | { ok: false; reason: string };

export async function saveToNotionAction(articleId: string): Promise<SaveToNotionActionResult> {
  await auth.protect();
  try {
    await saveArticleToNotion(articleId, { repo: notionSaveRepo, callCreatePage, parent: notionParent() });
    // 새로고침 없이도 카드가 DB의 저장 상태(notionPageId)를 따르도록 다시 그린다.
    refresh();
    return { ok: true };
  } catch (error) {
    console.error("[notion] 노션 저장 실패:", error);
    return { ok: false, reason: describeNotionSaveError(error) };
  }
}

export type DeleteArticleActionResult = { ok: true } | { ok: false; reason: string };

export async function deleteArticleAction(articleId: string): Promise<DeleteArticleActionResult> {
  await auth.protect();
  try {
    // 이미 지워진 기사(연타·오래된 화면)여도 화면에서 사라지면 되므로 성공으로 본다.
    await deleteArticle(articleId);
    // 카드 목록과 칩 개수를 다시 그린다.
    refresh();
    return { ok: true };
  } catch (error) {
    console.error("[news] 기사 삭제 실패:", error);
    return { ok: false, reason: describeDeleteArticleError(error) };
  }
}
