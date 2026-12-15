# UI 가이드 — AI 뉴스 수집기

이 문서는 'AI 뉴스 수집기' 화면을 만들 때 따르는 시각·상호작용 규칙이다. 스타일은 **Tailwind CSS v4**(`src/app/globals.css`의 `@import "tailwindcss"`) 유틸리티 클래스로만 작성하고, 별도 CSS 파일이나 UI 라이브러리는 쓰지 않는다. 화면 구성과 문구의 기준은 `PRD.md` 6절이며, 이 문서는 그것을 **어떻게 보이게 할지**를 정한다.

## 1. 원칙

1. **읽기가 먼저다.** 이 앱의 핵심 행동은 카드를 훑어 읽는 것이다. 장식보다 여백, 대비, 줄 간격을 우선한다.
2. **중립색 + 하나의 강조.** 화면은 `zinc` 계열 회색으로 구성하고, 강조는 "선택됨/주요 버튼"을 나타내는 진한 전경색 하나만 쓴다. 상태색(성공·오류)은 메시지에만 쓴다.
3. **같은 것은 같게.** 칩, 버튼, 카드는 아래 정의한 클래스 조합을 그대로 재사용한다. 새 변형이 필요하면 이 문서에 먼저 추가한다.
4. **다크 모드 동시 지원.** 기존 스캐폴드처럼 `prefers-color-scheme`를 따른다. 색을 지정하는 모든 클래스에는 `dark:` 짝을 함께 쓴다.
5. **한국어 문구는 PRD 그대로.** 버튼·상태·오류 문구는 `PRD.md`의 문장을 바꾸지 않고 쓴다.

## 2. 디자인 토큰

### 2.1 색

| 용도 | 라이트 | 다크 |
|---|---|---|
| 페이지 배경 | `bg-zinc-50` | `dark:bg-zinc-950` |
| 표면(헤더·카드·입력) | `bg-white` | `dark:bg-zinc-900` |
| 테두리 | `border-zinc-200` | `dark:border-zinc-800` |
| 본문 텍스트 | `text-zinc-900` | `dark:text-zinc-100` |
| 보조 텍스트(요약) | `text-zinc-700` | `dark:text-zinc-300` |
| 메타 텍스트(출처·날짜·개수) | `text-zinc-500` | `dark:text-zinc-400` |
| 강조(선택된 칩·주요 버튼) | `bg-zinc-900 text-white` | `dark:bg-zinc-100 dark:text-zinc-900` |
| 성공 메시지 | `text-emerald-700` | `dark:text-emerald-400` |
| 오류 메시지 | `text-red-600` | `dark:text-red-400` |

카테고리마다 다른 색을 주지 않는다. 카테고리는 사용자가 늘리고 지우는 값이라 색 규칙이 금방 무너지고, 카드가 산만해진다.

### 2.2 글꼴

- `layout.tsx`의 Geist는 라틴 문자만 담고 있어 한글은 대체 글꼴로 그려진다. `globals.css`의 `--font-sans`에 한글 시스템 글꼴을 이어 붙이고, `body`의 `font-family: Arial, …` 선언은 지워서 `font-sans`가 적용되게 한다.

  ```css
  @theme inline {
    --font-sans: var(--font-geist-sans), "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif;
  }
  ```

- 한국어 줄바꿈이 단어 중간에서 끊기지 않도록 제목과 요약에 `break-keep`을 쓴다.
- 날짜·개수처럼 숫자가 나란히 놓이는 곳에는 `tabular-nums`를 쓴다.

| 요소 | 클래스 |
|---|---|
| 페이지 제목(h1) | `text-xl font-semibold tracking-tight` |
| 카드 제목(h2) | `text-base font-semibold leading-snug break-keep sm:text-lg` |
| 요약 본문 | `text-sm leading-relaxed break-keep` |
| 메타·칩·버튼 | `text-xs` 또는 `text-sm`, `font-medium` |

### 2.3 간격·모양

- 기본 간격 단위는 4px(Tailwind 1). 섹션 사이 `gap-6`, 카드 사이 `gap-4`, 카드 안쪽 `p-5`.
- 모서리: 카드 `rounded-xl`, 버튼·입력 `rounded-lg`, 칩 `rounded-full`.
- 그림자는 카드에만 `shadow-sm`, 호버 시 `hover:shadow-md`. 다른 곳에는 쓰지 않는다.
- 콘텐츠 최대 폭 `max-w-6xl mx-auto`, 좌우 여백 `px-4 sm:px-6`.

### 2.4 포커스

키보드로 조작 가능한 모든 요소에 같은 포커스 링을 쓴다.

```
focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100
```

## 3. 전체 레이아웃

```
┌───────────────────────────────────────────────────────────────┐
│ AI 뉴스 수집기     뉴스   카테고리 관리                  (👤) │  ← 헤더
├───────────────────────────────────────────────────────────────┤
│  AI 뉴스 (총 24개의 뉴스)                    [뉴스 가져오기]  │  ← 페이지 머리
│  새 기사 5건 추가                                             │  ← 상태 메시지
│                                                               │
│  (전체 24) (LLM·모델 8) (연구 3) … (기타 2) (+ 카테고리 추가) │  ← 카테고리 바
│                                                               │
│  ┌────────┐ ┌────────┐ ┌────────┐                             │
│  │  카드  │ │  카드  │ │  카드  │                             │  ← 카드 그리드
│  └────────┘ └────────┘ └────────┘                             │
└───────────────────────────────────────────────────────────────┘
```

- `body`: `bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100`
- 헤더: `sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90`, 안쪽은 `mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6`
  - 앱 이름: `font-semibold`
  - 내비 링크(뉴스 / 카테고리 관리): `text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100`, 현재 페이지는 `text-zinc-900 font-medium dark:text-zinc-100` + `aria-current="page"`
  - `UserButton`은 `ml-auto`로 오른쪽 끝
- 본문: `<main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">`

## 4. 메인 화면 (`/`) — 대시보드

### 4.1 페이지 머리와 '뉴스 가져오기'

```tsx
<div className="flex flex-wrap items-center justify-between gap-3">
  <div className="flex items-center gap-3">
    <h1 className="text-xl font-semibold tracking-tight">AI 뉴스</h1>
    <NewsCountBadge />
  </div>
  <FetchNewsButton />
</div>
```

**뉴스 개수 배지** — 제목 옆에 DB에 수집된 기사 총 개수를 "총 N개의 뉴스"로 보여 준다. 검색·카테고리 선택과 무관한 전체 개수다(필터별 개수는 칩이 맡는다). 카드의 카테고리 배지와 같은 계열이되 높이를 고정한다.

`inline-flex h-6 items-center rounded-full bg-zinc-100 px-2.5 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300`

DB를 읽는 동안에는 같은 크기의 `animate-pulse` 자리 표시(`bg-zinc-200 dark:bg-zinc-800`)를 둔다.

`FetchNewsButton`은 **주요 버튼**(5.1) 스타일이다. 결과 메시지는 버튼 아래가 아니라 페이지 머리 바로 아래 한 줄에 둔다(`role="status"`, `text-sm`).

| 상태 | 버튼 | 메시지 |
|---|---|---|
| 대기 | "뉴스 가져오기" | — |
| 진행 중 | "가져오는 중…"(비활성) | — |
| 완료 | "뉴스 가져오기" | "새 기사 N건 추가" (성공색) |
| 일부 실패 | "뉴스 가져오기" | "새 기사 N건 추가 · M건 실패" / "The Verge 피드를 불러오지 못했습니다" (오류색, 줄 나눔) |

### 4.2 카테고리 바

카드 목록 바로 위에 놓인다. 맨 앞은 **전체**, 그다음 카테고리(이름순, `기타`는 맨 뒤), **맨 끝은 카테고리 추가 버튼**이다.

```tsx
<nav aria-label="카테고리" className="flex flex-wrap items-center gap-2">
  {/* 전체 + 카테고리 칩들 */}
  {/* 맨 끝: <AddCategoryChip /> */}
</nav>
```

- 칩이 많아지면 가로 스크롤 대신 **줄바꿈(`flex-wrap`)** 한다. 추가 버튼이 화면 밖으로 숨지 않게 하기 위해서다.
- 각 칩은 `/?category=<id>`로 가는 `<Link>`다(전체는 `/`). 선택된 칩에 `aria-current="page"`.
- 칩 안의 개수는 이름 뒤에 붙인다: `LLM·모델 <span>8</span>`.

**칩 스타일**

| 상태 | 클래스 |
|---|---|
| 기본 | `inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-sm text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800` |
| 선택됨 | `inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-900 bg-zinc-900 px-3 text-sm font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900` |
| 개수 | `text-xs tabular-nums opacity-60` |

### 4.3 카테고리 추가 버튼

칩 줄의 마지막에 놓이는 **점선 칩**이다. 눌러도 페이지를 떠나지 않고 그 자리에서 입력 칩으로 바뀐다. 이름만 받고, 분류 힌트인 설명은 `/categories`에서 편집한다.

```
대기      ( + 카테고리 추가 )                     ← 점선 테두리
입력      [ 로보틱스________ ] [추가] [취소]
진행      [ 로보틱스________ ] [추가 중…]          ← 입력·버튼 비활성
완료      … (로보틱스 2) ( + 카테고리 추가 )       ← 새 칩 추가, 상태 메시지 "기사 N건 재분류됨"
오류      [ LLM·모델________ ] [추가] [취소]
          이미 있는 카테고리입니다.                 ← 칩 바 아래, 오류색
```

- 대기 버튼: `inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-zinc-300 px-3 text-sm text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100`
- 입력: `h-8 w-40 rounded-full border border-zinc-300 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900`, 열릴 때 `autoFocus`, `aria-label="새 카테고리 이름"`
- 추가는 **작은 주요 버튼**, 취소는 **작은 텍스트 버튼**(5.1). 높이는 칩과 같은 `h-8`.
- 키보드: `Enter` 추가, `Esc` 취소(대기 상태로 돌아가며 추가 버튼에 포커스 복귀).
- 서버 호출은 `createCategoryAction`을 쓴다. 저장 후 재분류가 이어지므로 진행 문구는 "추가 중…" → "재분류 중…" 순서로 바꾸고, 끝나면 4.1의 상태 메시지 자리에 "기사 N건 재분류됨"을 표시한다.
- 검증 오류 문구는 PRD FR-4 그대로("이름을 입력하세요.", "이미 있는 카테고리입니다."). 입력에 `aria-invalid`와 `aria-describedby`로 오류 문단을 연결한다.

### 4.4 카드 그리드

```tsx
<ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
  {articles.map((a) => <li key={a.id}><NewsCard article={a} /></li>)}
</ul>
```

정렬은 발행일 최신순. 모바일 1열, `md` 2열, `lg` 3열.

### 4.5 뉴스 카드 (`NewsCard`)

```
┌──────────────────────────────────────┐
│ [LLM·모델]          TechCrunch · 12/10 │  ← 머리: 카테고리 배지 / 메타
│                                      │
│ 오픈AI, 새 추론 모델 공개              │  ← 제목(h2)
│                                      │
│ • 핵심 요약 1                         │
│ • 핵심 요약 2                         │  ← 3줄 요약
│ • 핵심 요약 3                         │
│ ──────────────────────────────────── │
│ 원문 보기 ↗                [뉴스 저장] │  ← 바닥: 링크 / 저장 버튼
└──────────────────────────────────────┘
```

```tsx
<article className="flex h-full flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
  <header className="flex items-center justify-between gap-2 text-xs">
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {category.name}
    </span>
    <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
      {source} · <time dateTime={iso}>{mmdd}</time>
    </span>
  </header>
  <h2 className="text-base font-semibold leading-snug break-keep sm:text-lg">{titleKo}</h2>
  <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed break-keep text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
    {summaryKo.map((s, i) => <li key={i}>{s}</li>)}
  </ul>
  <footer className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-zinc-500 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100">
      원문 보기 ↗
    </a>
    <NotionSaveButton />
  </footer>
</article>
```

- `h-full` + 바닥의 `mt-auto`로 같은 줄 카드의 바닥선을 맞춘다.
- 제목·요약은 자르지 않는다(`line-clamp` 금지). 요약이 3줄로 짧기 때문에 다 보여 주는 편이 읽기 쉽다.
- 출처 표기는 `TechCrunch` / `The Verge`, 날짜는 `MM/DD`.
- 카드 전체를 링크로 만들지 않는다. 안에 저장 버튼이 있어 클릭 대상이 겹친다.

**뉴스 저장 버튼** — 작은 보조 버튼(5.1) 스타일.

| 상태 | 문구 | 스타일 |
|---|---|---|
| 저장 전 | "뉴스 저장" | 작은 보조 버튼 |
| 저장 중 | "저장 중…" | 비활성 |
| 저장됨 | "저장됨" | 비활성, `text-emerald-700 dark:text-emerald-400`, 테두리 없음 |
| 실패 | "저장 실패 — 다시 시도" | 작은 보조 버튼 + `text-red-600 dark:text-red-400` |

### 4.6 빈 상태

카드 그리드 자리에 가운데 정렬한 점선 상자를 둔다.

```tsx
<div className="rounded-xl border border-dashed border-zinc-300 px-6 py-16 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
  아직 뉴스가 없습니다. '뉴스 가져오기'를 눌러보세요.
</div>
```

카테고리 필터 결과만 비었을 때는 "이 카테고리에 기사가 없습니다."를 같은 상자로 보여 준다.

## 5. 공통 컴포넌트

### 5.1 버튼

| 종류 | 용도 | 클래스 |
|---|---|---|
| 주요 | 뉴스 가져오기 | `inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300` |
| 작은 주요 | 카테고리 추가의 '추가' | 주요와 같되 `h-8 px-3 rounded-full` |
| 작은 보조 | 뉴스 저장, 수정 | `inline-flex h-8 items-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800` |
| 텍스트 | 취소 | `h-8 px-2 text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100` |
| 위험 | 삭제 | 작은 보조 + `text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950` |

모든 버튼에 2.4의 포커스 링을 더한다. 진행 중에는 `disabled`로 막고 문구를 "…중…" 형태로 바꾼다. 스피너 아이콘은 쓰지 않는다.

### 5.2 상태 메시지

`<p role="status" className="text-sm ...">`. 성공은 성공색, 실패는 오류색, 진행("재분류 중…")은 메타 텍스트 색. 메시지는 다음 동작이 시작될 때까지 남겨 둔다(자동으로 사라지지 않음).

## 6. 카테고리 관리 화면 (`/categories`)

메인과 같은 레이아웃·토큰을 쓴다.

- 목록은 표 대신 세로 리스트: `divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900`
- 행: `flex items-start justify-between gap-4 px-5 py-4`. 왼쪽에 이름(`font-medium`)·설명(`text-sm text-zinc-500`), 오른쪽에 기사 수(`text-sm tabular-nums text-zinc-500`)와 수정·삭제 버튼.
- `기타` 행은 버튼을 두지 않고 이름 옆에 `기본` 배지(카드의 카테고리 배지 스타일)를 붙인다.
- 인라인 수정은 행 자체가 입력 폼으로 바뀐다(이름·설명 입력 + 저장/취소).
- 삭제는 `confirm()` 대화상자로 확인한다: "'{이름}' 카테고리를 삭제할까요? 해당 기사는 '기타'로 옮겨진 뒤 재분류됩니다."
- 추가 폼은 목록 위에 이름·설명 입력과 주요 버튼을 한 줄로(모바일에서는 세로로) 둔다.

## 7. 반응형

| 폭 | 변화 |
|---|---|
| 기본(<768px) | 카드 1열, 페이지 머리의 버튼이 제목 아래로 줄바꿈될 수 있음 |
| `md`(≥768px) | 카드 2열 |
| `lg`(≥1024px) | 카드 3열 |

가로 스크롤이 생기지 않아야 한다. 긴 영문 URL·단어는 `break-words`로 감싼다.

## 8. 접근성 체크리스트

- [ ] 페이지마다 `h1` 하나, 카드 제목은 `h2`
- [ ] 카테고리 바는 `<nav aria-label="카테고리">`, 선택된 칩에 `aria-current="page"`
- [ ] 아이콘·기호만 있는 요소 없음(추가 버튼은 "+ 카테고리 추가" 문구 포함)
- [ ] 외부 링크는 `target="_blank" rel="noopener noreferrer"`
- [ ] 상태 메시지는 `role="status"`로 스크린리더에 알림
- [ ] 본문·보조 텍스트 대비 4.5:1 이상(`zinc-500` 이상 진하게, 배경 `white`/`zinc-50` 기준)
- [ ] 모든 상호작용 요소에 포커스 링, `Tab` 순서가 시각 순서와 같음
