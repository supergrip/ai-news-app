import { and, count, eq, inArray, isNull, lt } from "drizzle-orm";
import { db } from "./db";
import { articles, categories } from "./db/schema";
import { UserFacingError } from "./errors";
import type { NewsRepo } from "./news-service";

// news-service.ts가 db를 import하지 않도록 Drizzle 구현은 여기 둔다(테스트는 가짜 repo를 주입).
export const newsRepo: NewsRepo = {
  async deleteExpired(before) {
    const rows = await db
      .delete(articles)
      .where(and(lt(articles.publishedAt, before), isNull(articles.notionPageId)))
      .returning({ id: articles.id });
    return rows.length;
  },

  async existingUrls(urls) {
    const rows = await db.select({ url: articles.url }).from(articles).where(inArray(articles.url, urls));
    return new Set(rows.map((r) => r.url));
  },

  async defaultCategoryId() {
    const [row] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.isDefault, true))
      .limit(1);
    if (!row) throw new UserFacingError("기본 카테고리가 없습니다. npm run db:seed를 실행하세요.");
    return row.id;
  },

  async insertArticles(rows) {
    const inserted = await db
      .insert(articles)
      .values(rows)
      .onConflictDoNothing({ target: articles.url })
      .returning({ id: articles.id });
    return inserted.length;
  },
};

/** DB에 있는 기사 수(검색·카테고리 필터와 무관한 전체). */
export async function countArticles(): Promise<number> {
  const [row] = await db.select({ value: count() }).from(articles);
  return row?.value ?? 0;
}

/** 기사 한 건을 지운다. 이미 없으면 false. 노션 페이지는 건드리지 않는다. */
export async function deleteArticle(id: string): Promise<boolean> {
  const rows = await db.delete(articles).where(eq(articles.id, id)).returning({ id: articles.id });
  return rows.length > 0;
}
