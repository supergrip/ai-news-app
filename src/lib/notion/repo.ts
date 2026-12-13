import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { articles } from "../db/schema";
import type { NotionSaveRepo } from "./save";

// save.ts가 db를 import하지 않도록 Drizzle 구현은 여기 둔다(테스트는 가짜 repo를 주입).
export const notionSaveRepo: NotionSaveRepo = {
  async findArticle(id) {
    const row = await db.query.articles.findFirst({
      where: eq(articles.id, id),
      columns: { titleKo: true, summaryKo: true, url: true, source: true, publishedAt: true, notionPageId: true },
      with: { category: { columns: { name: true } } },
    });
    if (!row) return null;
    const { category, ...article } = row;
    return { ...article, categoryName: category.name };
  },

  async markSaved(id, notionPageId, savedAt) {
    // 동시에 두 번 저장돼도 처음 기록한 노션 페이지 id를 유지한다.
    await db
      .update(articles)
      .set({ notionPageId, notionSavedAt: savedAt })
      .where(and(eq(articles.id, id), isNull(articles.notionPageId)));
  },
};
