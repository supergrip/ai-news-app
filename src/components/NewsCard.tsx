import { DeleteArticleButton } from "@/components/DeleteArticleButton";
import { NotionSaveButton } from "@/components/NotionSaveButton";
import { SOURCE_LABELS, type FeedSource } from "@/lib/types";

// 서버 시간대와 상관없이 한국 날짜로 MM/DD를 만든다.
const dateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  month: "2-digit",
  day: "2-digit",
});

function formatMonthDay(date: Date): string {
  const parts = dateParts.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("month")}/${get("day")}`;
}

export interface NewsCardProps {
  article: {
    id: string;
    titleKo: string;
    summaryKo: string[];
    url: string;
    source: FeedSource;
    publishedAt: Date;
    notionPageId: string | null;
    category: { name: string };
  };
}

export function NewsCard({ article }: NewsCardProps) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
      <header className="flex items-center justify-between gap-2 text-xs">
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {article.category.name}
        </span>
        <div className="flex items-center gap-1">
          <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
            {SOURCE_LABELS[article.source]} ·{" "}
            <time dateTime={article.publishedAt.toISOString()}>
              {formatMonthDay(article.publishedAt)}
            </time>
          </span>
          <DeleteArticleButton articleId={article.id} />
        </div>
      </header>
      <h2 className="text-base font-semibold leading-snug break-keep break-words sm:text-lg">
        {article.titleKo}
      </h2>
      <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed break-keep break-words text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
        {article.summaryKo.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      <footer className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-zinc-500 hover:text-zinc-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:outline-zinc-100"
        >
          원문 보기 ↗
        </a>
        <NotionSaveButton articleId={article.id} saved={article.notionPageId !== null} />
      </footer>
    </article>
  );
}
