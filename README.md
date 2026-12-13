# AI 뉴스 수집기

해외 AI 뉴스(TechCrunch AI, The Verge AI)를 버튼 한 번으로 RSS에서 가져와 카드로 보여주고, 읽을 만한 기사는 카드의 버튼으로 노션 데이터베이스에 저장하는 개인용 웹앱입니다.

- **사용자 1명, 로컬 PC 전용**(`npm run dev`). 클라우드 배포는 하지 않습니다.
- 요구사항 전체는 [PRD.md](PRD.md)에 있습니다.

## 구현 현황

[구현 계획](docs/superpowers/plans/2026-12-10-ai-news-collector.md)의 9단계 중 일부가 끝난 상태입니다.

- [x] Clerk 로그인과 전체 화면·Server Action 보호
- [x] Neon + Drizzle 스키마, 마이그레이션, 기본 카테고리 시드
- [x] RSS 수집: 두 피드 병렬 수집(피드별 타임아웃 10초), **최근 24시간** 기사만, 이미 있는 URL 제외, 90일 지난 기사 정리
- [x] `/dashboard`: 뉴스 카드, 카테고리 필터 칩, '뉴스 가져오기' 버튼과 실패 이유 표시
- [x] 카드의 '뉴스 저장' 버튼으로 노션 MCP 서버를 통해 노션 DB에 저장
- [ ] Claude 번역·3줄 요약·카테고리 분류. 지금은 원문 제목과 RSS 요약을 그대로 보여주고 카테고리는 모두 `기타`로 들어갑니다
- [ ] `/categories`: 카테고리 추가·수정·삭제와 자동 재분류
- [ ] `/` 메인 화면. 지금은 Next.js 기본 화면이므로 대시보드는 `/dashboard`로 접속합니다

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, Server Actions, TypeScript), Tailwind CSS 4 |
| 로그인 | Clerk (`@clerk/nextjs`) |
| DB | Neon(서버리스 PostgreSQL) + Drizzle ORM 0.45 (`drizzle-orm/neon-http`) |
| RSS | `rss-parser` |
| 노션 저장 | `@notionhq/notion-mcp-server`(stdio) + `@modelcontextprotocol/sdk` 클라이언트 |
| 번역·요약·분류 (예정) | Claude API (`@anthropic-ai/sdk`) |
| 테스트 | Vitest |

## 준비물

- Node.js와 npm(`npx`로 노션 MCP 서버를 띄웁니다)
- 계정
  - [Neon](https://neon.tech): PostgreSQL DB
  - [Clerk](https://dashboard.clerk.com): 로그인
  - [Notion](https://www.notion.so/profile/integrations): 내부 통합(Internal integration)
  - [Anthropic](https://console.anthropic.com): Claude 분석이 구현된 뒤에 필요합니다

## 설정

### 1. 환경변수 (`.env.local`)

프로젝트 루트에 `.env.local`을 만듭니다. `.env*` 파일은 `.gitignore`에 들어 있어 커밋되지 않습니다.

```dotenv
# Neon
DATABASE_URL=postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in

# Notion
NOTION_TOKEN=ntn_...
NOTION_DATABASE_ID=0123456789abcdef0123456789abcdef

# Claude (분석 기능 구현 후 사용)
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-opus-5-5
```

`drizzle.config.ts`와 `scripts/`의 스크립트는 `@next/env`의 `loadEnvConfig`로 `.env.local`을 직접 읽습니다.

### 2. Neon

1. Neon에서 프로젝트를 만듭니다.
2. 대시보드의 **Connect**에서 연결 문자열을 복사해 `DATABASE_URL`에 넣습니다.

### 3. Clerk

1. Clerk 대시보드에서 애플리케이션을 만들고 키를 `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`에 넣습니다. `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`도 함께 둡니다.
2. 1인용 앱이므로 **Configure → Restrictions**에서 Sign-up을 비활성화하거나, Allowlist에 본인 이메일만 추가합니다.

로그인하지 않은 상태로 접속하면 `/sign-in`으로 이동하고 로그인 모달이 바로 열립니다. 로그인하면 원래 가려던 페이지로 돌아갑니다.

### 4. Notion

1. [통합 관리 페이지](https://www.notion.so/profile/integrations)에서 **내부 통합**을 만들고, 기능에서 콘텐츠 읽기·입력을 허용합니다. 발급된 토큰을 `NOTION_TOKEN`에 넣습니다.
2. 노션에 기사를 저장할 데이터베이스를 만들고 아래 속성을 **이름과 타입까지 정확히** 맞춥니다. 이름이 다르면 저장할 때 "노션 DB 속성이 맞지 않습니다" 오류가 납니다.

   | 속성 이름 | 타입 | 저장되는 값 |
   |---|---|---|
   | 제목 | 제목(title) | 기사 제목 |
   | 요약 | 텍스트(rich_text) | 요약(줄바꿈으로 구분) |
   | 카테고리 | 선택(select) | 저장 시점의 카테고리 |
   | 출처 | 선택(select) | TechCrunch / The Verge |
   | 원문 링크 | URL | 기사 URL |
   | 발행일 | 날짜(date) | 발행일(한국 날짜) |

   페이지 본문에는 요약이 글머리 기호 목록으로 들어갑니다.
3. 데이터베이스 페이지 오른쪽 위 **⋯ → 연결(Connections)**에서 1번에서 만든 통합을 추가합니다. 추가하지 않으면 "데이터베이스를 찾을 수 없습니다" 오류가 납니다.
4. 데이터베이스를 전체 페이지로 열고 URL에서 ID를 복사해 `NOTION_DATABASE_ID`에 넣습니다.
   `https://www.notion.so/<워크스페이스>/<32자리 ID>?v=...`에서 `?v=` 앞의 32자리 16진수가 데이터베이스 ID입니다.
5. (선택) 노션 MCP 서버의 도구 목록을 확인합니다. 저장에는 `API-post-page` 도구를 씁니다.

   ```bash
   npx tsx scripts/list-notion-tools.ts            # 도구 이름
   npx tsx scripts/list-notion-tools.ts --schema   # 입력 스키마까지
   ```

## 실행

```bash
npm install
npm run db:migrate   # drizzle/의 마이그레이션 적용 (개발 중에는 npm run db:push도 가능)
npm run db:seed      # 기본 카테고리 6개 추가 (여러 번 실행해도 안전)
npm run dev
```

브라우저에서 <http://localhost:3000/dashboard>를 열고 로그인합니다.

## 사용법

- **뉴스 가져오기**: 90일 지난 기사(노션에 저장한 기사는 제외)를 지우고, 두 피드에서 최근 24시간 기사 중 DB에 없는 것만 추가합니다. 결과로 "새 기사 N건 추가"가 표시되고, 피드 하나가 실패하면 나머지는 그대로 처리한 뒤 "○○ 피드를 불러오지 못했습니다: 이유"를 함께 보여줍니다.
- **카테고리 필터**: 칩을 누르면 해당 카테고리 기사만 보입니다(`/dashboard?category=<id>`). 칩에는 기사 수가 표시됩니다.
- **뉴스 저장**: 버튼이 "뉴스 저장" → "저장 중…" → "저장됨"으로 바뀌고, 실패하면 "저장 실패 — 다시 시도"가 됩니다. 이미 저장한 기사는 노션을 다시 호출하지 않습니다. 노션 행은 저장 시점의 기록이며 이후 앱에서 카테고리가 바뀌어도 갱신하지 않습니다.

기본 카테고리: `LLM·모델`, `비즈니스·투자`, `정책·규제`, `연구`, `제품·서비스`, `기타`(수정·삭제 불가 기본값)

## 스크립트

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` / `npm start` | 프로덕션 빌드 / 실행 |
| `npm run lint` | ESLint |
| `npm test` | Vitest 전체 실행 (네트워크·DB 없이 동작) |
| `npm run db:generate` | 스키마 변경으로 마이그레이션 파일 생성 |
| `npm run db:migrate` | 마이그레이션 적용 |
| `npm run db:push` | 스키마를 DB에 바로 반영 |
| `npm run db:studio` | Drizzle Studio |
| `npm run db:seed` | 기본 카테고리 추가 |

테스트 일부만 실행하기:

```bash
npx vitest run tests/feeds.test.ts                 # 파일 하나
npx vitest run -t "continues when one feed fails"  # 테스트 하나
```

## 프로젝트 구조

```
src/
  app/
    actions.ts          Server Actions (뉴스 가져오기, 노션 저장)
    dashboard/          뉴스 카드 목록 화면
    sign-in/            Clerk 로그인
  components/           CategoryFilter, FetchNewsButton, NewsCard, NotionSaveButton
  lib/
    feeds.ts            RSS 수집·정규화
    news-service.ts     가져오기 흐름 (정리 → 수집 → 중복 제외 → 저장)
    news-repo.ts        가져오기용 DB 접근
    db/                 Drizzle 클라이언트와 스키마
    notion/             노션 MCP 클라이언트, 페이지 인자, 저장 서비스
  proxy.ts              Clerk 인증 (Next 16의 middleware)
scripts/                seed.ts, list-notion-tools.ts
tests/                  Vitest 테스트와 RSS 픽스처
drizzle/                마이그레이션 SQL
docs/superpowers/       설계·구현 계획 문서
```

핵심 로직은 `src/lib/`의 함수로 두고 DB·RSS·MCP 클라이언트 같은 외부 의존은 인자로 주입하므로, 테스트는 네트워크와 DB 없이 돌아갑니다.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| 노션 토큰이 올바르지 않습니다 | `NOTION_TOKEN` 값 |
| 노션 통합에 이 데이터베이스 권한이 없습니다 / 데이터베이스를 찾을 수 없습니다 | `NOTION_DATABASE_ID`, 노션 DB의 **연결**에 통합이 추가됐는지 |
| 노션 DB 속성이 맞지 않습니다 | 위 속성 표의 이름·타입 |
| 데이터베이스 요청이 실패했습니다 | `DATABASE_URL`, Neon 프로젝트 상태, `npm run db:migrate` 실행 여부 |
| 기사가 하나도 추가되지 않음 | 최근 24시간 안에 새 기사가 없거나 이미 저장된 기사뿐인 경우입니다 |

노션 MCP 서버는 첫 저장 때 `npx -y @notionhq/notion-mcp-server`로 내려받아 실행하므로 첫 저장은 조금 느릴 수 있습니다.

## 관련 문서

- [PRD.md](PRD.md): 요구사항, UI 문구, 인수 조건
- [ui.md](ui.md): UI 가이드(디자인 토큰, 컴포넌트, 레이아웃)
- [구현 계획](docs/superpowers/plans/2026-12-10-ai-news-collector.md): 단계별 구현 계획
- [설계 문서](docs/superpowers/specs/2026-12-10-ai-news-collector-design.md): 설계 배경 (`CLAUDE_MODEL` 기본값은 계획 문서의 `claude-opus-5-5`가 우선)
