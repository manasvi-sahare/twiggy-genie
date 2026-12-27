import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { requireUser, type AuthUser } from "@/lib/auth";
import { ApiError } from "@/lib/http";
import { buildServer } from "@/lib/mcp/server";

export const runtime = "nodejs";

const fail = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers });

/** Rejects cross-site browser calls, then authenticates. Runs on every request. */
async function guard(req: Request): Promise<AuthUser | Response> {
  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = (process.env.MCP_ALLOWED_ORIGINS ?? "").split(",");
    const sameHost = URL.canParse(origin) && new URL(origin).host === req.headers.get("host");
    if (!sameHost && !allowed.includes(origin)) return fail(403, "Origin not allowed");
  }
  try {
    return await requireUser(req);
  } catch (error) {
    if (error instanceof ApiError) return fail(error.status, error.message, { "WWW-Authenticate": "Bearer" });
    console.error(error);
    return fail(500, "Internal error");
  }
}

// Stateless: a fresh server per request, so no session can outlive or cross a user.
export async function POST(req: Request): Promise<Response> {
  const user = await guard(req);
  if (user instanceof Response) return user;
  
  const server = buildServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(req);
  } finally {
    await server.close();
  }
}

// Without sessions there is no server stream to open (GET) or session to end (DELETE).
export async function GET(req: Request): Promise<Response> {
  const user = await guard(req);
  return user instanceof Response ? user : fail(405, "Method not allowed", { Allow: "POST" });
}
export const DELETE = GET;
