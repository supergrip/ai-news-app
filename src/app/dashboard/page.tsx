import { Suspense, type ReactNode } from "react";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { connection } from "next/server";
import { CategoryFilter } from "@/components/CategoryFilter";
import { FetchNewsButton } from "@/components/FetchNewsButton";
import { NewsCard } from "@/components/NewsCard";
import { SearchForm } from "@/components/SearchForm";
import { db } from "@/lib/db";
import { articles, categories } from "@/lib/db/schema";
import { countArticles } from "@/lib/news-repo";
import { likePatterns, parseQuery } from "@/lib/search";
import { formatNewsCount } from "@/lib/text";

const BASE_PATH = "/dashboard";

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="flex-1 bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight">AI 뉴스</h1>
            <Suspense fallback={<div aria-hidden className="h-6 w-24 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />}>
              <NewsCountBadge />
            </Suspense>
          </div>
          <FetchNewsButton />
        </div>
        {/* DB와 searchParams는 요청마다 읽으므로 Suspense 안에 둔다(cacheComponents). */}
        <Suspense fallback={<DashboardSkeleton />}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const { category, q } = await searchParams;
  const selectedId = typeof category === "string" && category ? category : null;
  const query = parseQuery(q);
  const searchCondition = query ? matchesQuery(query) : undefined;

  const [categoryRows, articleRows] = await Promise.all([
    // 검색 중이면 칩 개수도 검색 결과 기준으로 센다.
    db
      .select({
        id: categories.id,
        name: categories.name,
        isDefault: categories.isDefault,
        count: count(articles.id),
      })
      .from(categories)
      .leftJoin(articles, and(eq(articles.categoryId, categories.id), searchCondition))
      .groupBy(categories.id),
    db.query.articles.findMany({
      where: and(selectedId ? eq(articles.categoryId, selectedId) : undefined, searchCondition),
      orderBy: [desc(articles.publishedAt)],
      with: { category: { columns: { name: true } } },
    }),
  ]);

  // 이름순, 기본 카테고리(기타)는 맨 뒤.
  const sortedCategories = [...categoryRows].sort(
    (a, b) => Number(a.isDefault) - Number(b.isDefault) || a.name.localeCompare(b.name, "ko"),
  );
  const totalCount = categoryRows.reduce((sum, c) => sum + c.count, 0);

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <CategoryFilter
          basePath={BASE_PATH}
          categories={sortedCategories}
          totalCount={totalCount}
          selectedId={selectedId}
          query={query}
        />
        <SearchForm basePath={BASE_PATH} query={query} categoryId={selectedId} />
      </div>
      {articleRows.length === 0 ? (
        <EmptyState>
          {query
            ? `'${query}'에 맞는 기사가 없습니다.`
            : totalCount === 0
              ? "아직 뉴스가 없습니다. '뉴스 가져오기'를 눌러보세요."
              : "이 카테고리에 기사가 없습니다."}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {articleRows.map((article) => (
            <li key={article.id}>
              <NewsCard article={article} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** 수집된 기사 총 개수. 검색·카테고리와 무관하며, 가져오기·삭제 후 refresh()로 다시 그려진다. */
async function NewsCountBadge() {
  // 요청마다 DB를 읽어야 하므로 프리렌더링을 여기서 멈춘다(cacheComponents).
  await connection();
  const total = await countArticles();
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-zinc-100 px-2.5 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {formatNewsCount(total)}
    </span>
  );
}

/** 검색어의 모든 단어가 한국어 제목·원문 제목·요약 중 어딘가에 들어 있는 기사(대소문자 무시). */
function matchesQuery(query: string): SQL | undefined {
  return and(
    ...likePatterns(query).map((pattern) =>
      or(
        ilike(articles.titleKo, pattern),
        ilike(articles.originalTitle, pattern),
        sql`array_to_string(${articles.summaryKo}, ' ') ilike ${pattern}`,
      ),
    ),
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 px-6 py-16 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
      {children}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-8 w-20 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          ))}
        </div>
        <div className="h-8 w-full rounded-lg bg-zinc-200 lg:w-80 dark:bg-zinc-800" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-56 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        ))}
      </div>
    </div>
  );
}
