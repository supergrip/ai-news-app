import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

// 노션 MCP 서버 버전마다 도구 이름·인자 형식이 다르므로 실제 목록을 확인한다.
async function main() {
  const { getNotionMcp } = await import("../src/lib/notion/mcp-client");
  const client = await getNotionMcp();
  const { tools } = await client.listTools();
  const verbose = process.argv.includes("--schema");
  for (const tool of tools) {
    console.log(`- ${tool.name}: ${tool.description?.split("\n")[0] ?? ""}`);
    if (verbose) console.log(JSON.stringify(tool.inputSchema, null, 2));
  }
  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
