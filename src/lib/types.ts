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
