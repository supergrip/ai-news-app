import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

// 순서대로 넣어 created_at이 이 순서를 따르게 한다.
const DEFAULT_CATEGORIES = [
  { name: "LLM·모델", description: "대형 언어 모델, 파운데이션 모델 출시·성능·벤치마크" },
  { name: "비즈니스·투자", description: "AI 기업의 투자 유치, 인수합병, 실적, 파트너십" },
  { name: "정책·규제", description: "정부 정책, 법안, 규제, 소송, 저작권·윤리 논쟁" },
  { name: "연구", description: "논문, 연구 성과, 새로운 기법과 학계 동향" },
  { name: "제품·서비스", description: "AI 기능이 들어간 앱·기기·서비스 출시와 업데이트" },
  { name: "기타", description: "다른 카테고리에 맞지 않는 기사", isDefault: true },
];

async function main() {
  // 환경변수를 먼저 로드한 뒤 db를 불러와야 DATABASE_URL을 읽는다.
  const { db } = await import("../src/lib/db");
  const { categories } = await import("../src/lib/db/schema");

  let inserted = 0;
  for (const category of DEFAULT_CATEGORIES) {
    const rows = await db
      .insert(categories)
      .values(category)
      .onConflictDoNothing({ target: categories.name })
      .returning({ id: categories.id });
    inserted += rows.length;
  }
  console.log(`기본 카테고리 ${inserted}개 추가 (이미 있는 ${DEFAULT_CATEGORIES.length - inserted}개는 유지)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
