# MCP Setup

Endpoint: `/mcp` (Streamable HTTP, stateless). Every request needs `Authorization: Bearer <token>`.
POST carries all traffic. GET and DELETE return 405 because there are no sessions.

Tools: search_restaurants, get_menu, add_to_cart (quantity 0 removes), view_cart, preview_order, place_order, track_order, cancel_order.

## Token
With `npm run dev` running: `npm run token -- veg Bengaluru 1000 peanut`. Valid 24 hours.

## MCP Inspector
    npx @modelcontextprotocol/inspector
Transport: Streamable HTTP. URL: http://localhost:3000/mcp. Connect through the Inspector's proxy.
Add header `Authorization` = `Bearer <token>`.

## Public HTTPS (needed for hosted clients)
    cloudflared tunnel --url http://localhost:3000
Use `https://<tunnel-host>/mcp`. The whole app becomes public, including /api/eval/token: stop the tunnel after testing.

## Claude (claude.ai / Desktop)
1. Add a custom connector with the URL `https://<tunnel-host>/mcp`.
2. Choose no sign-in, then under Request headers (may be under Advanced) add
   `Authorization` = `Bearer <token>`.

Docs: https://claude.com/docs/connectors/custom/remote-mcp

## Claude Code
    claude mcp add --transport http twiggy http://localhost:3000/mcp --header "Authorization: Bearer <token>"

## ChatGPT
**Not supported yet.** ChatGPT custom apps use OAuth or no authentication and cannot send a fixed token
(https://developers.openai.com/apps-sdk/build/auth). This server needs OAuth 2.1 added first.
Do not remove authentication to work around it.

## Origins
Browser requests from another host are refused. Allow one with `MCP_ALLOWED_ORIGINS=https://a.example`.
