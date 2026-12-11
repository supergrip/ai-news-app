# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 프로젝트

1인용·로컬 전용(`npm run dev`, 배포 없음) Next.js 앱. 두 RSS 피드에서 AI 뉴스를 가져와 Claude가 기사마다 한국어 제목·3줄 요약·카테고리를 만들고 카드로 보여주며, 선택한 카드를 노션 MCP 서버를 통해 노션에 저장한다. UI 문구는 한국어.

기준 문서(우선순위 순):
- `docs/superpowers/plans/2026-12-10-ai-news-collector.md` — 정확한 인터페이스·파일 구조·"Global Constraints"가 담긴 9단계 구현 계획. Task 순서대로 따른다.
- `PRD.md` — 요구사항, 한국어 UI 문구·오류 메시지, 인수 조건.
- `docs/superpowers/specs/2026-12-10-ai-news-collector-design.md` — 설계 배경. 이 문서의 `CLAUDE_MODEL` 기본값은 낡았으며 계획 문서의 `claude-opus-5-5`가 우선.

## 명령어

- `npm run dev` / `npm run build` / `npm run lint` (`eslint`, flat config)
- `npm test` → `vitest run` (스크립트는 계획 Task 1에서 추가). 파일 하나: `npx vitest run tests/feeds.test.ts`, 테스트 하나: `npx vitest run -t "continues when one feed fails"`
- DB (Task 1 이후): `docker compose up -d` → `npx prisma migrate dev` → `npx prisma db seed`
- 노션 MCP 도구 확인: `npx tsx scripts/list-notion-tools.ts`

인수 조건: `npm test`, `npm run build`, `npm run lint`가 모두 통과해야 한다.

## 아키텍처

- Next.js App Router + Server Actions(`src/app/actions.ts`). Clerk가 `/sign-in`을 뺀 모든 경로와 Server Action을 보호한다(Next 16은 `middleware.ts`가 아니라 `src/proxy.ts`).
- 핵심 로직은 `src/lib/`의 순수 함수·서비스로 두고 외부 의존(Prisma, Claude, RSS, MCP 클라이언트)은 인자로 주입한다. 그래서 Vitest가 네트워크·DB 없이 단위 테스트한다. 새 로직도 이 형태를 유지한다.
- 가져오기 흐름(`news-service.ts`): 노션에 저장되지 않은 90일 지난 기사 삭제 → 두 피드 병렬 수집(피드별 타임아웃 10초) → DB에 있는 URL 제외 → 기사별 Claude 분석(`p-limit(5)`) → 저장. 피드·기사 하나의 실패는 격리하고 결과에 보고할 뿐 전체를 중단하지 않는다. 실패한 기사는 저장하지 않으므로 다음 가져오기 때 재시도된다.
- Claude 호출(`claude.ts`): 새 기사당 1회. 재분류는 20건씩 묶어 1회 호출하고 카테고리만 바꾼다. 모델 `process.env.CLAUDE_MODEL ?? "claude-opus-5-5"`, effort `low`, 구조화 JSON 출력을 zod로 검증, `stop_reason === "refusal"`은 실패 처리, 서버 측 폴백은 `client.beta.messages.create({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })`. 목록에 없는 카테고리 이름은 공백·대소문자를 무시하고 매칭하고, 그래도 없으면 `기타`.
- 노션 저장(`src/lib/notion/`): 앱 서버가 MCP 클라이언트(`@modelcontextprotocol/sdk`, stdio)로 `@notionhq/notion-mcp-server` 자식 프로세스(`globalThis` 캐시)에 붙어 페이지 생성 도구를 직접 호출한다. Claude는 개입하지 않는다. 도구 이름·인자 형식은 서버 버전마다 다르므로 `listTools`로 확인하고 도구 이름은 상수로 둔다. Windows에서 `npx` 실행이 실패하면 `npx.cmd`. `notionPageId`가 있는 기사는 MCP를 다시 호출하지 않는다. 노션 행은 저장 시점 스냅샷이며 재분류로 갱신하지 않는다.

## 주의사항

- `next.config.ts`에 `cacheComponents`와 `partialPrefetching`이 켜져 있다(스캐폴드 기본값). DB를 읽는 페이지 작성 방식에 영향을 주므로 페이지 작성 전 `node_modules/next/dist/docs/`를 읽는다.
- Prisma는 7.10.1로 고정(CLI와 `@prisma/client` 버전이 같아야 함. npm의 `prisma` `latest` 태그는 8.0 RC). Prisma 7은 `prisma.config.ts`와 `@prisma/adapter-pg`가 필요하다.
- `@types/node`는 `^24`(vitest 5 peer 요구사항). 설치 시 `eslint-config-next`의 ESLint 10 peer 경고는 예상된 것이다.
- 환경변수는 `.env.local`에만 둔다: `DATABASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `NOTION_TOKEN`, `NOTION_DATABASE_ID`.
