# Twiggy Genie

AI food ordering: Commerce API and MCP server (Next.js, Prisma, SQLite).

## Run
    npm install
    # .env: copy .env.example and set JWT_SECRET to 32+ random characters
    npx prisma migrate deploy
    npx prisma generate
    npx prisma db seed
    npm run dev

## Get a test token
    npm run token -- veg Bengaluru 1000 peanut
Arguments: diet (veg, jain, eggetarian, nonveg), city, budget in rupees, comma-separated allergens.

## Test
    npm test
    npm run smoke        # REST, needs npm run dev
    npm run mcp:smoke    # MCP, needs npm run dev

See docs/API.md and docs/MCP_SETUP.md.
