"use server";

import { auth } from "@clerk/nextjs/server";
import { refresh } from "next/cache";
import { newsRepo } from "@/lib/news-repo";
import { fetchNews, type FetchNewsResult } from "@/lib/news-service";

export async function fetchNewsAction(): Promise<FetchNewsResult> {
  await auth.protect();
  const result = await fetchNews({ repo: newsRepo });
  // 대시보드의 카드·칩 개수를 새 데이터로 다시 그린다.
  refresh();
  return result;
}
