import { relations, sql } from "drizzle-orm";
import { boolean, index, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { FeedSource } from "../types";

// drizzle-kit이 tsconfig의 "@/" 별칭을 해석하지 못하므로 상대 경로로 import한다.

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const categories = pgTable(
  "categories",
  {
    id: id(),
    name: text("name").notNull().unique(),
    description: text("description"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    // 기본 카테고리(기타)는 하나만 존재해야 한다.
    uniqueIndex("categories_single_default_idx").on(t.isDefault).where(sql`${t.isDefault}`),
  ],
);

export const articles = pgTable(
  "articles",
  {
    id: id(),
    url: text("url").notNull().unique(),
    source: text("source").$type<FeedSource>().notNull(),
    originalTitle: text("original_title").notNull(),
    originalContent: text("original_content").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    titleKo: text("title_ko").notNull(),
    summaryKo: text("summary_ko").array().notNull(),
    // 카테고리를 지우려면 먼저 기사를 기타로 옮겨야 한다.
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    notionPageId: text("notion_page_id"),
    notionSavedAt: timestamp("notion_saved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("articles_published_at_idx").on(t.publishedAt),
    index("articles_category_id_idx").on(t.categoryId),
  ],
);

export const categoriesRelations = relations(categories, ({ many }) => ({
  articles: many(articles),
}));

export const articlesRelations = relations(articles, ({ one }) => ({
  category: one(categories, { fields: [articles.categoryId], references: [categories.id] }),
}));

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Article = typeof articles.$inferSelect;
export type NewArticle = typeof articles.$inferInsert;
