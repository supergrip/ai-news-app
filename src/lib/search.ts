/** 검색어 최대 길이. 넘으면 자른다. */
export const MAX_QUERY_LENGTH = 100;

/** searchParams의 q를 검색어로 정리한다: 앞뒤 공백 제거, 연속 공백 하나로. 비면 null. */
export function parseQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const query = raw.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH).trim();
  return query || null;
}

/** 검색어를 공백 단위 단어로 나누고, 단어마다 부분 일치용 LIKE 패턴(`%단어%`)을 만든다. */
export function likePatterns(query: string): string[] {
  // Postgres LIKE의 기본 이스케이프 문자는 `\`이므로 `\`·`%`·`_`를 글자 그대로 찾게 한다.
  return query
    .split(" ")
    .filter(Boolean)
    .map((term) => `%${term.replace(/[\\%_]/g, "\\$&")}%`);
}

/** 대시보드 주소에 카테고리·검색어 쿼리를 붙인다. */
export function dashboardHref(basePath: string, params: { category?: string | null; q?: string | null }): string {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.q) search.set("q", params.q);
  const qs = search.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
