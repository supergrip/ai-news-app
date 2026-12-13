export type FeedSource = "techcrunch" | "theverge";

export interface FeedItem {
  url: string;
  source: FeedSource;
  title: string;
  content: string;
  /** RSS의 짧은 요약(평문). Claude 요약 전까지 summaryKo 임시값으로 쓴다. */
  summary: string;
  publishedAt: Date;
}

export interface CategoryRef {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
}

/** 카드·노션 '출처'에 보여 줄 이름 */
export const SOURCE_LABELS: Record<FeedSource, string> = {
  techcrunch: "TechCrunch",
  theverge: "The Verge",
};
