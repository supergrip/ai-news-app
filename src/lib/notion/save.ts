import { UserFacingError } from "../errors";
import { buildCreatePageArgs, type NotionArticle } from "./page-args";

export interface NotionSaveRepo {
  findArticle(id: string): Promise<(NotionArticle & { notionPageId: string | null; categoryName: string }) | null>;
  markSaved(id: string, notionPageId: string, savedAt: Date): Promise<void>;
}

export interface NotionSaveDeps {
  repo: NotionSaveRepo;
  callCreatePage(args: Record<string, unknown>): Promise<{ id: string }>;
  parent: Record<string, string>;
}

/** 기사 하나를 노션 DB에 한 행으로 저장한다. 이미 저장된 기사는 MCP를 다시 부르지 않는다. */
export async function saveArticleToNotion(
  articleId: string,
  deps: NotionSaveDeps,
  now = new Date(),
): Promise<{ notionPageId: string; alreadySaved: boolean }> {
  const article = await deps.repo.findArticle(articleId);
  if (!article) throw new UserFacingError("기사를 찾을 수 없습니다. 새로고침 후 다시 시도하세요.");
  if (article.notionPageId) return { notionPageId: article.notionPageId, alreadySaved: true };

  const { id } = await deps.callCreatePage(buildCreatePageArgs(article, article.categoryName, deps.parent));
  await deps.repo.markSaved(articleId, id, now);
  return { notionPageId: id, alreadySaved: false };
}
