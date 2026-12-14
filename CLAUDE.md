# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 프로젝트

1인용·로컬 전용(`npm run dev`, 배포 없음) Next.js 앱. 두 RSS 피드에서 AI 뉴스를 가져와 Claude가 기사마다 한국어 제목·3줄 요약·카테고리를 만들고 카드로 보여주며, 선택한 카드를 노션 MCP 서버를 통해 노션에 저장한다. UI 문구는 한국어.

기준 문서(우선순위 순):
- `docs/superpowers/plans/2026-12-10-ai-news-collector.md` — 정확한 인터페이스·파일 구조·"Global Constraints"가 담긴 9단계 구현 계획. Task 순서대로 따른다.
- `PRD.md` — 요구사항, 한국어 UI 문구·오류 메시지, 인수 조건.
- `ui.md` — UI 가이드. Tailwind 디자인 토큰(zinc 중립색·다크 모드), 칩·버튼·카드 클래스 조합, 메인 대시보드(카테고리 바 끝의 '카테고리 추가' 칩 포함)·`/categories` 레이아웃, 접근성 체크리스트. 화면을 만들거나 고칠 때 따른다. 문구는 PRD가 우선.
- `docs/superpowers/specs/2026-12-10-ai-news-collector-design.md` — 설계 배경. 이 문서의 `CLAUDE_MODEL` 기본값은 낡았으며 계획 문서의 `claude-opus-5-5`가 우선.

## 명령어

- `npm run dev` / `npm run build` / `npm run lint` (`eslint`, flat config)
- `npm test` → `vitest run` (스크립트는 계획 Task 1에서 추가). 파일 하나: `npx vitest run tests/feeds.test.ts`, 테스트 하나: `npx vitest run -t "continues when one feed fails"`
- DB(Neon, Drizzle): `npm run db:push`(스키마 즉시 반영) 또는 `npm run db:generate` → `npm run db:migrate`, `npm run db:studio`. 시드는 Task 1에서 추가
- 노션 MCP 도구 확인: `npx tsx scripts/list-notion-tools.ts`
- 기능 개발 흐름: `/news-workflow [브랜치 이름]`(`.claude/commands/news-workflow.md`). main 확인 → 브랜치 생성(이름이 없으면 기능을 묻고 소문자-하이픈 이름 제안) → 개발 → '완료'/'done' 입력 시 변경 목록과 커밋 메시지(`feat:`/`fix:`/`docs:` + 한국어) 제안 → 확인 후 커밋·main 병합 → 요약

인수 조건: `npm test`, `npm run build`, `npm run lint`가 모두 통과해야 한다.

## 아키텍처

- Next.js App Router + Server Actions(`src/app/actions.ts`). Clerk가 `/sign-in`을 뺀 모든 경로와 Server Action을 보호한다(Next 16은 `middleware.ts`가 아니라 `src/proxy.ts`).
- 핵심 로직은 `src/lib/`의 순수 함수·서비스로 두고 외부 의존(Drizzle DB, Claude, RSS, MCP 클라이언트)은 인자로 주입한다. 그래서 Vitest가 네트워크·DB 없이 단위 테스트한다. 새 로직도 이 형태를 유지한다.
- 가져오기 흐름(`news-service.ts`): 노션에 저장되지 않은 90일 지난 기사 삭제 → 두 피드 병렬 수집(피드별 타임아웃 10초) → DB에 있는 URL 제외 → 기사별 Claude 분석(`p-limit(5)`) → 저장. 피드·기사 하나의 실패는 격리하고 결과에 보고할 뿐 전체를 중단하지 않는다. 실패한 기사는 저장하지 않으므로 다음 가져오기 때 재시도된다.
- Claude 호출(`claude.ts`): 새 기사당 1회. 재분류는 20건씩 묶어 1회 호출하고 카테고리만 바꾼다. 모델 `process.env.CLAUDE_MODEL ?? "claude-opus-5-5"`, effort `low`, 구조화 JSON 출력을 zod로 검증, `stop_reason === "refusal"`은 실패 처리, 서버 측 폴백은 `client.beta.messages.create({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })`. 목록에 없는 카테고리 이름은 공백·대소문자를 무시하고 매칭하고, 그래도 없으면 `기타`.
- 노션 저장(`src/lib/notion/`): 앱 서버가 MCP 클라이언트(`@modelcontextprotocol/sdk`, stdio)로 `@notionhq/notion-mcp-server` 자식 프로세스(`globalThis` 캐시)에 붙어 페이지 생성 도구를 직접 호출한다. Claude는 개입하지 않는다. 도구 이름·인자 형식은 서버 버전마다 다르므로 `listTools`로 확인하고 도구 이름은 상수로 둔다. Windows에서 `npx` 실행이 실패하면 `npx.cmd`. `notionPageId`가 있는 기사는 MCP를 다시 호출하지 않는다. 노션 행은 저장 시점 스냅샷이며 재분류로 갱신하지 않는다.

## 주의사항

- `next.config.ts`에 `cacheComponents`와 `partialPrefetching`이 켜져 있다(스캐폴드 기본값). DB를 읽는 페이지 작성 방식에 영향을 주므로 페이지 작성 전 `node_modules/next/dist/docs/`를 읽는다.
- DB는 Neon(서버리스 Postgres) + Drizzle ORM(`drizzle-orm` 0.45, `drizzle-kit` 0.31; npm의 1.0은 RC라 쓰지 않음). 드라이버는 `drizzle-orm/neon-http`(`@neondatabase/serverless`)로 HTTP 요청마다 쿼리하므로 커넥션 풀·`globalThis` 캐시가 없고 대화형 트랜잭션을 지원하지 않는다(여러 쓰기를 묶어야 하면 `db.batch`). `import { db } from "@/lib/db"`, 스키마는 `src/lib/db/schema.ts`, 마이그레이션 출력은 `drizzle/`.
- `drizzle.config.ts`와 스크립트는 `.env.local`을 자동으로 읽지 않으므로 `@next/env`의 `loadEnvConfig(process.cwd())`로 로드한다.
- `@types/node`는 `^24`(vitest 5 peer 요구사항). 설치 시 `eslint-config-next`의 ESLint 10 peer 경고는 예상된 것이다.
- 환경변수는 `.env.local`에만 둔다: `DATABASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `NOTION_TOKEN`, `NOTION_DATABASE_ID`.
- 메인 화면의 인라인 '카테고리 추가' 칩은 `ui.md`에만 있고 PRD·계획에는 없다(계획은 `/categories`에서만 추가). 구현 시 `createCategoryAction`을 재사용한다.
- Geist는 한글을 담지 않으므로 `globals.css`의 `--font-sans`에 한글 시스템 글꼴을 잇고 `body`의 Arial 선언을 지운다(`ui.md` 2.2).
