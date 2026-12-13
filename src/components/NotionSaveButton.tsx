"use client";

import { useState, useTransition } from "react";
import { saveToNotionAction } from "@/app/actions";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100";

// ui.md 5.1 '작은 보조' 버튼
const SECONDARY = `inline-flex h-8 items-center rounded-lg border border-zinc-200 px-3 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800 ${FOCUS}`;

/** 카드 바닥의 노션 저장 버튼. 저장 중에는 비활성이라 연타해도 노션 행은 하나만 생긴다. */
export function NotionSaveButton({ articleId, saved }: { articleId: string; saved: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [savedNow, setSavedNow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveToNotionAction(articleId);
        if (result.ok) setSavedNow(true);
        else setError(result.reason);
      } catch (err) {
        console.error(err);
        setError("노션 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  if (saved || savedNow) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex h-8 items-center px-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
      >
        저장됨
      </button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        title={error ?? undefined}
        className={`${SECONDARY} ${
          error ? "text-red-600 dark:text-red-400" : "text-zinc-700 dark:text-zinc-300"
        }`}
      >
        {isPending ? "저장 중…" : error ? "저장 실패 — 다시 시도" : "뉴스 저장"}
      </button>
      <p role="status" className="max-w-56 text-right text-xs text-red-600 empty:hidden dark:text-red-400">
        {error}
      </p>
    </div>
  );
}
