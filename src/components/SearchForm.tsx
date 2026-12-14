import Form from "next/form";
import Link from "next/link";
import { MAX_QUERY_LENGTH, dashboardHref } from "@/lib/search";

const INPUT =
  "h-8 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm placeholder:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:placeholder:text-zinc-500 dark:focus-visible:outline-zinc-100";
const BUTTON =
  "inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 px-3 text-sm font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-100";
const CLEAR_LINK =
  "inline-flex h-8 shrink-0 items-center px-2 text-sm text-zinc-500 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:outline-zinc-100";

export interface SearchFormProps {
  basePath: string;
  query: string | null;
  categoryId: string | null;
}

// GET 폼이라 Enter·'검색' 버튼 모두 basePath?q=...로 이동한다. 선택한 카테고리는 숨은 필드로 유지한다.
// 카테고리 바와 같은 줄 오른쪽 끝에 놓인다(lg 미만에서는 칩 아래 전체 폭).
export function SearchForm({ basePath, query, categoryId }: SearchFormProps) {
  return (
    <Form action={basePath} role="search" className="flex w-full items-center gap-2 lg:w-80 lg:shrink-0">
      {categoryId && <input type="hidden" name="category" value={categoryId} />}
      {/* key: 검색어가 바뀌는 내비게이션(검색 지우기 등)마다 입력값을 새로 채운다. */}
      <input
        key={query ?? ""}
        type="search"
        name="q"
        defaultValue={query ?? ""}
        maxLength={MAX_QUERY_LENGTH}
        placeholder="키워드로 뉴스 검색"
        aria-label="뉴스 검색어"
        className={INPUT}
      />
      <button type="submit" className={BUTTON}>
        검색
      </button>
      {query && (
        <Link href={dashboardHref(basePath, { category: categoryId })} className={CLEAR_LINK}>
          검색 지우기
        </Link>
      )}
    </Form>
  );
}
