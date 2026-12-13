"use client";

import { useState, useTransition } from "react";
import { fetchNewsAction } from "@/app/actions";
import { SOURCE_LABELS } from "@/components/NewsCard";

const BUTTON =
  "inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-100";

type Status = { ok: boolean; lines: string[] };

// 페이지 머리(flex-wrap) 안에 놓인다. 메시지는 basis-full로 머리 바로 아래 한 줄을 차지한다.
export function FetchNewsButton() {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status | null>(null);

  function handleClick() {
    setStatus(null);
    startTransition(async () => {
      try {
        const result = await fetchNewsAction();
        if (!result.ok) {
          setStatus({ ok: false, lines: [`뉴스를 가져오지 못했습니다: ${result.reason}`] });
          return;
        }
        setStatus({
          ok: result.failedFeeds.length === 0,
          lines: [
            `새 기사 ${result.added}건 추가`,
            ...result.failedFeeds.map(
              ({ source, reason }) => `${SOURCE_LABELS[source]} 피드를 불러오지 못했습니다: ${reason}`,
            ),
          ],
        });
      } catch (error) {
        console.error(error);
        setStatus({ ok: false, lines: ["뉴스를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요."] });
      }
    });
  }

  return (
    <>
      <button type="button" onClick={handleClick} disabled={isPending} className={BUTTON}>
        {isPending ? "가져오는 중…" : "뉴스 가져오기"}
      </button>
      <p
        role="status"
        className={`basis-full text-sm empty:hidden ${
          status?.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
        }`}
      >
        {status?.lines.map((line, i) => (
          <span key={i} className="block">
            {line}
          </span>
        ))}
      </p>
    </>
  );
}
