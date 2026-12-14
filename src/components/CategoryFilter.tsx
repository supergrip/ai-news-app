import Link from "next/link";
import { dashboardHref } from "@/lib/search";

const CHIP_BASE =
  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100";
const CHIP_IDLE =
  "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800";
const CHIP_SELECTED =
  "border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900";

export interface CategoryFilterProps {
  basePath: string;
  categories: { id: string; name: string; count: number }[];
  totalCount: number;
  selectedId: string | null;
  /** 칩을 눌러도 검색어를 유지한다. */
  query: string | null;
}

export function CategoryFilter({ basePath, categories, totalCount, selectedId, query }: CategoryFilterProps) {
  const chips = [
    { key: "all", href: dashboardHref(basePath, { q: query }), name: "전체", count: totalCount, selected: selectedId === null },
    ...categories.map((c) => ({
      key: c.id,
      href: dashboardHref(basePath, { category: c.id, q: query }),
      name: c.name,
      count: c.count,
      selected: c.id === selectedId,
    })),
  ];

  return (
    <nav aria-label="카테고리" className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          aria-current={chip.selected ? "page" : undefined}
          className={`${CHIP_BASE} ${chip.selected ? CHIP_SELECTED : CHIP_IDLE}`}
        >
          {chip.name}
          <span className="text-xs tabular-nums opacity-60">{chip.count}</span>
        </Link>
      ))}
      {/* '+ 카테고리 추가' 칩은 createCategoryAction(계획 Task 7)이 생기면 여기 맨 끝에 붙인다. */}
    </nav>
  );
}
