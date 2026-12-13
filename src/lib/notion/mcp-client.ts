import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { UserFacingError } from "../errors";

// dev 서버의 HMR이 모듈을 다시 불러와도 노션 MCP 서버 프로세스는 하나만 띄운다.
const globalForNotion = globalThis as unknown as { notionMcp?: Promise<Client> };

/** 로컬 노션 MCP 서버(stdio)에 연결한 클라이언트. 연결이 끊기면 다음 호출에서 다시 띄운다. */
export function getNotionMcp(): Promise<Client> {
  globalForNotion.notionMcp ??= connect().catch((error) => {
    globalForNotion.notionMcp = undefined;
    throw error;
  });
  return globalForNotion.notionMcp;
}

async function connect(): Promise<Client> {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new UserFacingError("NOTION_TOKEN이 설정되지 않았습니다. .env.local을 확인하세요.");

  // cross-spawn으로 실행하므로 Windows에서도 npx.cmd 대신 npx로 충분하다.
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "@notionhq/notion-mcp-server"],
    env: { ...process.env, NOTION_TOKEN: token } as Record<string, string>,
    stderr: "inherit",
  });
  transport.onclose = () => {
    globalForNotion.notionMcp = undefined;
  };

  const client = new Client({ name: "ai-news-collector", version: "0.1.0" });
  await client.connect(transport);
  return client;
}

/** 노션 MCP 서버(@notionhq/notion-mcp-server 2.x)의 페이지 생성 도구. scripts/list-notion-tools.ts로 확인했다. */
export const CREATE_PAGE_TOOL = "API-post-page";

/** 저장할 노션 DB. 데이터 소스가 하나인 DB는 database_id parent로 바로 행을 만들 수 있다. */
export function notionParent(): Record<string, string> {
  const databaseId = process.env.NOTION_DATABASE_ID;
  if (!databaseId) throw new UserFacingError("NOTION_DATABASE_ID가 설정되지 않았습니다. .env.local을 확인하세요.");
  return { database_id: databaseId };
}

export async function callCreatePage(args: Record<string, unknown>): Promise<{ id: string }> {
  const client = await getNotionMcp();
  return parseCreatePageResult(await client.callTool({ name: CREATE_PAGE_TOOL, arguments: args }));
}

const NOTION_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "노션 토큰이 올바르지 않습니다. .env.local의 NOTION_TOKEN을 확인하세요.",
  restricted_resource: "노션 통합에 이 데이터베이스 권한이 없습니다. 노션 DB의 '연결'에 통합을 추가하세요.",
  object_not_found:
    "노션 데이터베이스를 찾을 수 없습니다. NOTION_DATABASE_ID와, 노션 DB의 '연결'에 통합이 추가됐는지 확인하세요.",
  rate_limited: "노션 요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
};

/**
 * 도구 결과의 첫 text를 노션 API 응답(JSON)으로 읽는다. 노션 API 오류는 isError 없이
 * `{ object: "error", code, message }`로 오므로 둘 다 실패로 처리한다.
 */
export function parseCreatePageResult(result: Record<string, unknown>): { id: string } {
  const first = Array.isArray(result.content) ? result.content[0] : undefined;
  const text: string = first?.type === "text" && typeof first.text === "string" ? first.text : "";

  if (result.isError) throw new Error(`노션 MCP 도구 오류: ${text || "내용 없음"}`);

  let data: { id?: unknown; object?: unknown; status?: unknown; code?: unknown; message?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`노션 MCP 응답을 해석하지 못했습니다: ${text.slice(0, 200)}`);
  }

  if (data.object === "error" || data.status === "error") {
    const code = typeof data.code === "string" ? data.code : "";
    const message = typeof data.message === "string" ? data.message : text;
    if (Object.hasOwn(NOTION_ERROR_MESSAGES, code)) throw new UserFacingError(NOTION_ERROR_MESSAGES[code]);
    if (code === "validation_error") {
      throw new UserFacingError(`노션 DB 속성이 맞지 않습니다(README의 속성 표 확인): ${message}`);
    }
    throw new Error(`노션 API 오류(${code || "unknown"}): ${message}`);
  }

  if (typeof data.id !== "string") throw new Error(`노션 응답에 페이지 id가 없습니다: ${text.slice(0, 200)}`);
  return { id: data.id };
}
