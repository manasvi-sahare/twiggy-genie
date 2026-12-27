import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const res = await fetch(`${BASE}/api/eval/token`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 1000 }),
});
const { token } = await res.json();
const client = new Client({ name: "smoke", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
  requestInit: { headers: { authorization: `Bearer ${token}` } },
}));
const { tools } = await client.listTools();
console.log("Tools:", tools.map((t) => t.name).join(", "));
const found = await client.callTool({ name: "search_restaurants", arguments: { maxPrice: 500 } });
if (found.isError || tools.length !== 8) { console.error(found.content); process.exit(1); }
console.log("Open restaurants:", found.structuredContent.restaurants.length);
console.log("MCP SMOKE TEST PASSED");
await client.close();
