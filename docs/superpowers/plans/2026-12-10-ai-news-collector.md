# AI 뉴스 수집기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **실행 방식(사용자 선택):** 직접 진행 — superpowers:executing-plans로 이 세션에서 순서대로 구현, 마지막에 전체 브랜치 리뷰 1회.


**Goal:** TechCrunch·The Verge AI RSS를 버튼 한 번으로 수집해 Claude로 한국어 제목·3줄 요약·카테고리를 만들고 카드로 보여주며, 카드 단위로 노션 MCP 서버를 통해 노션 DB에 저장하는 1인용 로컬 Next.js 앱.

**Architecture:** Next.js App Router + Server Actions. 핵심 로직은 `src/lib/`의 순수 함수/서비스로 두고 외부 의존(DB, Claude, RSS, MCP)은 인자로 주입해 Vitest로 단위 테스트한다. 노션 저장은 앱 서버가 MCP 클라이언트로 로컬 `@notionhq/notion-mcp-server`(stdio)를 띄워 페이지 생성 도구를 직접 호출한다.

**Tech Stack:** Next.js(최신, TypeScript, Tailwind, `src/` 디렉터리), Clerk(`@clerk/nextjs`), Neon(서버리스 Postgres) + Drizzle ORM(`drizzle-orm/neon-http`), `@anthropic-ai/sdk` + `zod`, `rss-parser`, `p-limit`, `@modelcontextprotocol/sdk`, `@notionhq/notion-mcp-server`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-ai-news-collector-design.md`

## Global Constraints

- 1인 사용, 로컬 실행 전용(`npm run dev`). 배포 관련 코드 없음.
- 피드 URL(정확히): `https://techcrunch.com/category/artificial-intelligence/feed/`, `https://www.theverge.com/rss/ai-artificial-intelligence/index.xml` — `src/lib/feeds.ts`의 상수 배열 `FEEDS`.
- 기사 중복 키: `Article.url`(unique). 이미 있는 URL은 Claude 호출 금지.
- 기본 카테고리 시드(이 순서): `LLM·모델`, `비즈니스·투자`, `정책·규제`, `연구`, `제품·서비스`, `기타`. `기타`는 `isDefault=true`, 삭제·이름변경 불가.
- 자동 정리: `publishedAt`이 90일 지난 기사 중 `notionPageId`가 null인 것을 '뉴스 가져오기' 시작 시 삭제.
- Claude: 모델은 `process.env.CLAUDE_MODEL ?? "claude-opus-5-5"`, `output_config.effort: "low"`, 구조화 출력(`output_config.format` JSON schema). `stop_reason === "refusal"`은 해당 건 실패로 처리. 서버 측 폴백 사용: `client.beta.messages.create({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", ... })`.
- 번역·요약: 기사당 1회 호출, 동시 5건(`p-limit(5)`). 재분류: 20건씩 묶어 1회 호출.
- 노션은 저장 시점 스냅샷. 재분류는 노션을 건드리지 않음.
- 환경변수(`.env.local`, `.env.example`에 키만): `DATABASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `NOTION_TOKEN`, `NOTION_DATABASE_ID`.
- UI 문구는 한국어.

## Review Focus

1. **피드 하나가 다운/타임아웃** → 다른 피드는 계속 처리되고 결과 메시지에 실패한 출처가 표시되어야 함. (Task 5 테스트 `continues when one feed fails`)
2. **Claude가 목록에 없는/대소문자·공백만 다른 카테고리명 반환** → 공백 trim·대소문자 무시 매칭, 그래도 없으면 `기타`. (Task 4 테스트 `resolveCategoryId`)
3. **'Notion 저장' 연타 또는 이미 저장된 기사 재요청** → 노션 행이 하나만 생겨야 함: 버튼은 pending 중 비활성, 서버는 `notionPageId`가 있으면 MCP 호출 없이 기존 id 반환. (Task 8 테스트 `does not call MCP twice`)
4. **카테고리 이름 빈 값/중복/‘기타’ 수정·삭제 시도** → 한국어 오류 메시지, DB 변경과 재분류 없음. (Task 7 테스트 `rejects invalid category edits`)
5. **RSS 항목에 링크 없음 / 날짜 없음 / 본문이 HTML** → 링크 없으면 건너뜀, 날짜 없으면 수집 시각 사용, HTML 태그·엔티티 제거. (Task 3 테스트)

---

## File Structure

```
.env.example
drizzle.config.ts                drizzle-kit 설정 (.env.local 로드)
drizzle/                         drizzle-kit 마이그레이션 출력
scripts/seed.ts                  기본 카테고리
vitest.config.ts
src/proxy.ts                     Clerk 보호 (Next 15 이하면 src/middleware.ts)
src/lib/db/index.ts              Drizzle 클라이언트 (`db`)
src/lib/db/schema.ts             Category, Article 테이블
src/lib/types.ts                 공유 타입
src/lib/text.ts                  stripHtml
src/lib/feeds.ts                 FEEDS, parseFeed, fetchAllFeeds
src/lib/claude.ts                analyzeArticle, classifyBatch
src/lib/categories.ts            resolveCategoryId, validateCategoryInput
src/lib/news-service.ts          fetchNews (정리→수집→중복제외→분석→저장)
src/lib/recategorize.ts          recategorizeAll
src/lib/notion/page-args.ts      buildCreatePageArgs
src/lib/notion/mcp-client.ts     getNotionMcp (싱글턴), callCreatePage
src/lib/notion/save.ts           saveArticleToNotion
src/app/actions.ts               Server Actions (fetchNewsAction, saveToNotionAction, category CRUD actions)
src/app/layout.tsx, page.tsx, categories/page.tsx, sign-in/[[...sign-in]]/page.tsx
src/components/NewsCard.tsx, FetchNewsButton.tsx, CategoryFilter.tsx, CategoryManager.tsx
scripts/list-notion-tools.ts     MCP 도구 이름/스키마 확인용
tests/*.test.ts                  Vitest
README.md                        설정 절차(Clerk, Notion 통합/DB, Neon)
```

---

### Task 1: 프로젝트 스캐폴딩 + DB

**Files:**
- Create: Next.js 기본 파일 일체, `.env.example`, `drizzle.config.ts`, `src/lib/db/schema.ts`, `src/lib/db/index.ts`, `scripts/seed.ts`, `src/lib/types.ts`, `vitest.config.ts`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces:
  - `db` (default export 아님, `export const db`) from `src/lib/db/index.ts`(`@/lib/db`) — neon-http 드라이버라 `globalThis` 캐시 불필요. (연결 설정은 완료됨)
  - `src/lib/types.ts`:
    ```ts
    export type FeedSource = "techcrunch" | "theverge";
    export interface FeedItem { url: string; source: FeedSource; title: string; content: string; publishedAt: Date }
    export interface CategoryRef { id: string; name: string; description: string | null; isDefault: boolean }
    ```
  - Drizzle 테이블(`pgTable`, 아래는 필드 명세. `cuid()` 대신 `text` PK + `$defaultFn(() => crypto.randomUUID())`, `String[]`는 `text().array()`):
    - `Category { id String @id @default(cuid()); name String @unique; description String?; isDefault Boolean @default(false); createdAt DateTime @default(now()); articles Article[] }`
    - `Article { id String @id @default(cuid()); url String @unique; source String; originalTitle String; originalContent String; publishedAt DateTime; titleKo String; summaryKo String[]; categoryId String; category Category @relation(...); notionPageId String?; notionSavedAt DateTime?; createdAt DateTime @default(now()) }` + `@@index([publishedAt])`
  - (구현 완료) 테이블 `categories`·`articles`, 컬럼은 snake_case. `articles.category_id`는 `onDelete: "restrict"`라 카테고리 삭제 전 기사를 `기타`로 옮겨야 함(`db.batch`). `is_default` 부분 유니크 인덱스로 기본 카테고리는 하나만. 시드 `npm run db:seed`는 `onConflictDoNothing`으로 재실행 안전. 마이그레이션 `drizzle/0000_*.sql`.

- [ ] **Step 1:** 폴더가 비어 있지 않으므로(`docs/` 존재) 임시 폴더에 `npx create-next-app@latest`(TypeScript, ESLint, Tailwind, App Router, `src/`, import alias `@/*`)를 만든 뒤 내용을 프로젝트 루트로 옮김. `git init`.
- [ ] **Step 2:** 의존성 설치: `@clerk/nextjs @anthropic-ai/sdk zod rss-parser p-limit @modelcontextprotocol/sdk drizzle-orm @neondatabase/serverless` / dev: `drizzle-kit vitest tsx`. (Drizzle·Neon 설치와 연결 설정은 완료됨)
- [ ] **Step 3:** `.env.example`(Global Constraints의 키 목록), 스키마, 시드(Global Constraints 순서, upsert로 재실행 안전) 작성. `package.json`에 `"test": "vitest run"`, `"db:seed": "tsx scripts/seed.ts"` 추가.
- [ ] **Step 4:** `tests/smoke.test.ts` — `expect(1 + 1).toBe(2)` 수준으로 Vitest 동작 확인.
- [ ] **Step 5:** 검증: `npm run db:generate` → `npm run db:migrate` → `npm run db:seed` → `npm run db:studio`(또는 Neon 콘솔)에서 카테고리 6개 확인 → `npm test` PASS → `npm run dev`로 기본 페이지 뜸.
- [ ] **Step 6:** spec 6.6의 `CLAUDE_MODEL` 기본값을 `claude-opus-5-5`로 수정(Global Constraints와 일치), 이 계획 문서를 `docs/superpowers/plans/`에 저장. 커밋 (spec·plan 문서 포함): `git add -A && git commit -m "chore: scaffold Next.js app with Drizzle and Neon"`

### Task 2: Clerk 로그인 보호

**Files:**
- Create: `src/proxy.ts`(Next 16+) 또는 `src/middleware.ts`(Next 15 이하), `src/app/sign-in/[[...sign-in]]/page.tsx`
- Modify: `src/app/layout.tsx`(`<ClerkProvider>`, 헤더에 `<UserButton />`)

**Interfaces:**
- Produces: 모든 경로 보호. `/sign-in(.*)`만 공개. 이후 Server Action은 첫 줄에서 `await auth.protect()` 호출(`@clerk/nextjs/server`).

- [ ] **Step 1:** `clerkMiddleware` + `createRouteMatcher(["/sign-in(.*)"])`로 공개 경로 외 `auth.protect()`. 설치된 `@clerk/nextjs` 문서의 matcher config를 그대로 사용.
- [ ] **Step 2:** `<SignIn />` 페이지, `.env.local`에 `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in` 추가.
- [ ] **Step 3:** README에 "Clerk 대시보드 → Restrictions에서 Sign-up 비활성화(또는 allowlist에 본인 이메일)" 절차 기록.
- [ ] **Step 4:** 검증: 시크릿 창에서 `http://localhost:3000/` → `/sign-in`으로 리다이렉트, 로그인 후 `/` 접근 가능.
- [ ] **Step 5:** 커밋 `feat: protect app with Clerk sign-in`

### Task 3: RSS 수집·정규화

**Files:**
- Create: `src/lib/text.ts`, `src/lib/feeds.ts`
- Test: `tests/feeds.test.ts`, `tests/fixtures/techcrunch.xml`, `tests/fixtures/theverge.xml`(각 2~3개 item의 축약본, 하나는 link 없음·하나는 pubDate 없음·HTML 본문 포함)

**Interfaces:**
- Consumes: `FeedItem`, `FeedSource`
- Produces:
  - `stripHtml(html: string): string` — 태그 제거, `&amp;` 등 엔티티 디코딩, 공백 정리.
  - `export const FEEDS: { source: FeedSource; url: string }[]`
  - `parseFeed(xml: string, source: FeedSource, now?: Date): Promise<FeedItem[]>` — `rss-parser`의 `parseString`. content 우선순위: `content:encoded` → `content` → `contentSnippet`/`description`. 원문 최대 8000자까지만 보관.
  - `fetchAllFeeds(fetcher?: (url: string) => Promise<string>): Promise<{ items: FeedItem[]; failedSources: FeedSource[] }>` — `Promise.allSettled`, 피드별 10초 타임아웃.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `stripHtml("<p>A &amp; B</p>\n<br/>C")` → `"A & B C"`
  - `parseFeed(techcrunchFixture, "techcrunch")` → link 없는 항목 제외, 각 item `source === "techcrunch"`, `content`에 `<` 없음
  - pubDate 없는 항목 → `publishedAt`이 인자로 준 `now`와 같음
  - `fetchAllFeeds`에 theverge URL만 throw하는 fetcher 주입 → `failedSources` = `["theverge"]`, techcrunch 항목은 반환됨 (Review Focus 1)
- [ ] **Step 2:** `npm test -- feeds` → FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npm test -- feeds` → PASS
- [ ] **Step 5:** 커밋 `feat: fetch and normalize RSS feeds`

### Task 4: Claude 번역·요약·분류

**Files:**
- Create: `src/lib/claude.ts`, `src/lib/categories.ts`
- Test: `tests/claude.test.ts`, `tests/categories.test.ts`

**Interfaces:**
- Consumes: `FeedItem`, `CategoryRef`
- Produces:
  - `type AnalyzeResult = { titleKo: string; summary: string[] /* 정확히 3개 */; category: string }`
  - `analyzeArticle(item: Pick<FeedItem,"title"|"content">, categories: CategoryRef[], client?: Anthropic): Promise<AnalyzeResult>`
  - `classifyBatch(articles: { id: string; title: string; content: string }[], categories: CategoryRef[], client?: Anthropic): Promise<{ id: string; category: string }[]>`
  - `resolveCategoryId(name: string, categories: CategoryRef[]): string` — trim + 대소문자 무시 매칭, 실패 시 `isDefault` 카테고리 id.
  - `getClaude(): Anthropic` — 모듈 싱글턴.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `resolveCategoryId(" 연구 ", cats)` → 연구 id; `resolveCategoryId("Robotics", cats)` → 기타 id; `resolveCategoryId("llm·모델", cats)`(대소문자 차이) → `LLM·모델` id (Review Focus 2)
  - `analyzeArticle`: `beta.messages.create`를 흉내 내는 fake client 주입. 응답 `content: [{type:"text", text: JSON.stringify({titleKo:"제목", summary:["a","b","c"], category:"연구"})}]`, `stop_reason:"end_turn"` → 파싱 결과 일치. 요청 인자에 `model`, `output_config.effort === "low"`, `output_config.format.type === "json_schema"`, `fallbacks === "default"` 포함 확인.
  - `stop_reason: "refusal"` → reject; summary가 2개인 JSON → reject(zod 검증)
  - `classifyBatch`: fake 응답 `{results:[{id:"a",category:"연구"}]}` → `[{id:"a",category:"연구"}]`
- [ ] **Step 2:** `npm test -- claude categories` → FAIL
- [ ] **Step 3:** 구현. zod 스키마 → `z.toJSONSchema()`로 `output_config.format = { type: "json_schema", schema }`, 응답 텍스트를 같은 zod 스키마로 `parse`. 호출: `client.beta.messages.create({ model, max_tokens: 4000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "low", format }, system, messages })`. 시스템 프롬프트: 영어 AI 뉴스를 한국어로 번역·요약하는 편집자, 제목은 자연스러운 한국어, 요약은 핵심만 3문장, 카테고리는 주어진 목록의 이름 중 정확히 하나(설명 참고). `thinking` 파라미터는 보내지 않음.
- [ ] **Step 4:** `npm test -- claude categories` → PASS
- [ ] **Step 5:** 커밋 `feat: translate, summarize and classify articles with Claude`

### Task 5: 뉴스 가져오기 서비스

**Files:**
- Create: `src/lib/news-service.ts`
- Test: `tests/news-service.test.ts`

**Interfaces:**
- Consumes: `fetchAllFeeds`, `analyzeArticle`, `resolveCategoryId`, `db`
- Produces:
  - `interface NewsDeps { fetchFeeds: typeof fetchAllFeeds; analyze: typeof analyzeArticle; repo: { deleteExpired(before: Date): Promise<number>; existingUrls(urls: string[]): Promise<Set<string>>; listCategories(): Promise<CategoryRef[]>; insertArticle(data: NewArticle): Promise<void> } }`
  - `type FetchNewsResult = { added: number; failed: number; failedSources: FeedSource[]; deleted: number }`
  - `fetchNews(deps?: Partial<NewsDeps>, now?: Date): Promise<FetchNewsResult>` — 기본값은 실제 Drizzle(`db`) repo.
  - `export const RETENTION_DAYS = 90`

- [ ] **Step 1: 실패하는 테스트 작성** (in-memory fake repo)
  - 이미 있는 URL 1건 + 새 URL 2건 → `analyze` 2번만 호출, `added === 2`
  - `analyze`가 1건 throw → `added === 1, failed === 1`, 나머지는 저장됨
  - `deleteExpired`가 `now - 90일`로 호출됨
  - `continues when one feed fails`: `fetchFeeds`가 `failedSources:["theverge"]` 반환 → 결과에 그대로 전달 (Review Focus 1)
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현(`p-limit(5)`, 개별 try/catch) → **Step 4:** PASS
- [ ] **Step 5:** 커밋 `feat: fetch news pipeline with dedupe and retention`

### Task 6: 메인 화면 (카드·필터·가져오기 버튼)

**Files:**
- Create: `src/app/actions.ts`(이 태스크에서는 `fetchNewsAction`만), `src/components/NewsCard.tsx`, `FetchNewsButton.tsx`, `CategoryFilter.tsx`
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`(상단 내비: 뉴스 / 카테고리 관리)

**Interfaces:**
- Consumes: `fetchNews`, `db`
- Produces:
  - `fetchNewsAction(): Promise<FetchNewsResult>` (`"use server"`, `auth.protect()`, 끝에 `revalidatePath("/")`)
  - `NewsCard` props: `{ article: { id; titleKo; summaryKo: string[]; url; source; publishedAt: Date; notionPageId: string | null; category: { name } } }` — Task 8에서 저장 버튼을 붙임.
  - 필터는 URL 쿼리 `/?category=<id>`; 없으면 전체. 정렬 `publishedAt desc`.

- [ ] **Step 1:** 서버 컴포넌트 `page.tsx`에서 카테고리·기사 조회, `CategoryFilter`(칩, 현재 선택 강조, 카테고리별 개수), 카드 그리드(모바일 1열, md 2열, lg 3열). 카드 구성은 spec 6.1 스케치대로; 출처 표기 `TechCrunch`/`The Verge`, 날짜 `MM/DD`.
- [ ] **Step 2:** `FetchNewsButton`(client): `useTransition`으로 pending 중 "가져오는 중…" 비활성, 완료 후 "새 기사 N건 추가" + 실패 시 "M건 실패", `failedSources` 있으면 "The Verge 피드를 불러오지 못했습니다".
- [ ] **Step 3:** 빈 상태 문구: "아직 뉴스가 없습니다. '뉴스 가져오기'를 눌러보세요."
- [ ] **Step 4:** 검증: `npm run dev` → 가져오기 → 카드에 한국어 제목·3줄 요약·카테고리 표시 → 다시 누르면 "새 기사 0건" → 칩 클릭 시 해당 카테고리만.
- [ ] **Step 5:** 커밋 `feat: news card list with category filter and fetch button`

### Task 7: 카테고리 관리 + 자동 재분류

**Files:**
- Create: `src/lib/recategorize.ts`, `src/components/CategoryManager.tsx`, `src/app/categories/page.tsx`
- Modify: `src/lib/categories.ts`(`validateCategoryInput`), `src/app/actions.ts`(카테고리 액션)
- Test: `tests/recategorize.test.ts`, `tests/categories.test.ts`(추가)

**Interfaces:**
- Consumes: `classifyBatch`, `resolveCategoryId`, `CategoryRef`
- Produces:
  - `validateCategoryInput(input: { name: string; description?: string }, existing: CategoryRef[], editingId?: string): { ok: true; name: string; description: string | null } | { ok: false; error: string }` — 빈 이름: `"이름을 입력하세요."`, 중복: `"이미 있는 카테고리입니다."`, `기타` 수정: `"'기타'는 수정할 수 없습니다."`
  - `recategorizeAll(deps?: { classify: typeof classifyBatch; repo: { listArticles(): Promise<{id;originalTitle;originalContent;categoryId}[]>; listCategories(): Promise<CategoryRef[]>; updateCategory(id: string, categoryId: string): Promise<void> } }): Promise<{ updated: number; failedBatches: number }>` — 20건 배치, 배치 실패 시 해당 기사 카테고리 유지.
  - Actions: `createCategoryAction(fd)`, `updateCategoryAction(id, fd)`, `deleteCategoryAction(id)` → 각각 `{ ok: boolean; error?: string; updated?: number }`. 삭제는 트랜잭션으로 해당 기사 → 기타 이동 후 삭제, 그다음 재분류. 모두 `revalidatePath("/")`, `revalidatePath("/categories")`.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `rejects invalid category edits`: 빈 이름, 기존과 같은 이름(대소문자·공백 무시), `기타` 수정 → `ok:false` + 위 문구 (Review Focus 4)
  - `recategorizeAll`: 기사 45건 → `classify` 3번 호출(20/20/5); 두 번째 배치 throw → `failedBatches === 1`, 그 20건은 `updateCategory` 미호출; 반환 카테고리 이름이 바뀐 기사만 `updateCategory` 호출
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5:** UI: 목록(이름·설명·기사 수), 추가 폼, 인라인 수정, 삭제(확인 대화상자), `기타`는 수정/삭제 버튼 없음. 저장 중 "재분류 중…" 표시 후 "기사 N건 재분류됨".
- [ ] **Step 6:** 검증: "로보틱스"(설명: 로봇·휴머노이드·자율주행) 추가 → 관련 기사 이동 확인; 삭제 → 해당 기사 기타 → 재분류.
- [ ] **Step 7:** 커밋 `feat: category management with automatic recategorization`

### Task 8: 노션 MCP 저장

**Files:**
- Create: `scripts/list-notion-tools.ts`, `src/lib/notion/mcp-client.ts`, `src/lib/notion/page-args.ts`, `src/lib/notion/save.ts`
- Modify: `src/app/actions.ts`(`saveToNotionAction`), `src/components/NewsCard.tsx`(저장 버튼)
- Test: `tests/notion.test.ts`

**Interfaces:**
- Produces:
  - `getNotionMcp(): Promise<Client>` — `@modelcontextprotocol/sdk`의 `Client` + `StdioClientTransport({ command: "npx", args: ["-y", "@notionhq/notion-mcp-server"], env: { ...process.env, NOTION_TOKEN } })`, `globalThis` 캐시, 연결 끊기면 다음 호출에서 재연결. Windows에서 `npx` 실행이 실패하면 `command: "npx.cmd"`.
  - `export const CREATE_PAGE_TOOL` — Step 1에서 확인한 실제 도구 이름.
  - `buildCreatePageArgs(article: { titleKo; summaryKo: string[]; url; source: FeedSource; publishedAt: Date }, categoryName: string, parent: Record<string, string>): Record<string, unknown>` — 속성: `제목`(title), `요약`(rich_text, 3줄 개행 결합), `카테고리`(select), `출처`(select: `TechCrunch`/`The Verge`), `원문 링크`(url), `발행일`(date, ISO 날짜) + children: 요약 3개 `bulleted_list_item`.
  - `saveArticleToNotion(articleId: string, deps?: { callCreatePage(args): Promise<{ id: string }>; repo }): Promise<{ notionPageId: string; alreadySaved: boolean }>`
  - `saveToNotionAction(articleId: string): Promise<{ ok: boolean; error?: string }>`

- [ ] **Step 1: 도구 확인 (탐색)** — `scripts/list-notion-tools.ts`(`npx tsx scripts/list-notion-tools.ts`)로 `listTools()` 출력. 페이지 생성 도구 이름(예: `API-post-page`)과 `parent` 형식(`database_id` vs `data_source_id`), 중첩 객체를 객체로 받는지 JSON 문자열로 받는지 확인해 `CREATE_PAGE_TOOL`·`parent`·인자 형식을 확정. `data_source_id`가 필요하면 `retrieve-a-database` 도구로 `NOTION_DATABASE_ID`의 첫 data source id를 조회해 캐시하는 로직을 `mcp-client.ts`에 추가.
- [ ] **Step 2: 실패하는 테스트 작성**
  - `buildCreatePageArgs` → `properties.제목.title[0].text.content === titleKo`, `출처.select.name === "The Verge"`, `원문 링크.url === url`, `발행일.date.start === "2026-12-10"`, children 3개
  - `does not call MCP twice`: `notionPageId`가 이미 있는 기사 → `callCreatePage` 미호출, `alreadySaved:true` (Review Focus 3)
  - 신규 저장 → `callCreatePage` 1회, repo에 `notionPageId`·`notionSavedAt` 기록
  - `callCreatePage`가 MCP `isError: true` 결과 → reject, DB 미변경
- [ ] **Step 3:** FAIL → **Step 4:** 구현(`callTool` 결과 `content[0].text`를 JSON 파싱해 `id` 추출) → **Step 5:** PASS
- [ ] **Step 6:** 카드 버튼: 저장 전 "Notion 저장", pending 중 비활성 "저장 중…", 성공 후 "저장됨 ✓"(비활성), 실패 시 "저장 실패 — 다시 시도".
- [ ] **Step 7:** 검증: 노션에 위 6개 속성을 가진 DB 생성·통합 연결 → 카드 저장 → 노션에 행 생성·속성 값 확인 → 새로고침 후에도 "저장됨 ✓".
- [ ] **Step 8:** 커밋 `feat: save articles to Notion via MCP server`

### Task 9: README와 전체 점검

**Files:**
- Create/Modify: `README.md`

- [ ] **Step 1:** README: 필요 계정·키 발급(Clerk, Anthropic, Notion 내부 통합), 노션 DB 속성 표(이름·타입 정확히), DB를 통합에 공유하는 법, `NOTION_DATABASE_ID` 찾는 법, 실행 순서(Neon 프로젝트 생성·`DATABASE_URL` 설정 → `npm run db:migrate` → `npm run db:seed` → `npm run dev`).
- [ ] **Step 2:** 전체 검증: `npm test` 전부 PASS, `npm run build` 성공, `npm run lint` 오류 없음, spec 8절 체크리스트를 브라우저에서 수행.
- [ ] **Step 3:** 커밋 `docs: setup guide`
