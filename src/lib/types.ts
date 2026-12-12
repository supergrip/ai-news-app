export type FeedSource = "techcrunch" | "theverge";

export interface FeedItem {
  url: string;
  source: FeedSource;
  title: string;
  content: string;
  publishedAt: Date;
}

export interface CategoryRef {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
}
