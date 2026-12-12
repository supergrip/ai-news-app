import { Suspense, type ReactNode } from "react";
import { count, desc, eq } from "drizzle-orm";
import { CategoryFilter } from "@/components/CategoryFilter";
import { FetchNewsButton } from "@/components/FetchNewsButton";
import { NewsCard } from "@/components/NewsCard";
import { db } from "@/lib/db";
import { articles, categories } from "@/lib/db/schema";

const BASE_PATH = "/dashboard";

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="flex-1 bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">AI 뉴스</h1>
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
  const { category } = await searchParams;
  const selectedId = typeof category === "string" && category ? category : null;

  const [categoryRows, articleRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        isDefault: categories.isDefault,
        count: count(articles.id),
      })
      .from(categories)
      .leftJoin(articles, eq(articles.categoryId, categories.id))
      .groupBy(categories.id),
    db.query.articles.findMany({
      where: selectedId ? eq(articles.categoryId, selectedId) : undefined,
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
      <CategoryFilter
        basePath={BASE_PATH}
        categories={sortedCategories}
        totalCount={totalCount}
        selectedId={selectedId}
      />
      {articleRows.length === 0 ? (
        <EmptyState>
          {totalCount === 0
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
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-8 w-20 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-56 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        ))}
      </div>
    </div>
  );
}
