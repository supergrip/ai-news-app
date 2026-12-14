"use client";

import { useState, useTransition } from "react";
import { deleteArticleAction } from "@/app/actions";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100";

/** 카드 오른쪽 위의 X 버튼. 확인 후 DB에서 기사를 지우고, 목록을 다시 그려 카드를 없앤다. */
export function DeleteArticleButton({ articleId }: { articleId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    if (!confirm("이 기사를 삭제할까요?")) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteArticleAction(articleId);
        if (!result.ok) setError(result.reason);
      } catch (err) {
        console.error(err);
        setError("기사 삭제에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={error ? `기사 삭제 실패: ${error}` : "기사 삭제"}
      title={error ?? "기사 삭제"}
      className={`-my-1 -mr-2 inline-flex size-8 items-center justify-center rounded-lg text-lg leading-none transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-red-950 dark:hover:text-red-400 ${FOCUS} ${
        error ? "text-red-600 dark:text-red-400" : "text-zinc-400 dark:text-zinc-500"
      }`}
    >
      <span aria-hidden>×</span>
    </button>
  );
}
