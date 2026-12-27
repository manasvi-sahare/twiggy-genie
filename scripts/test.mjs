import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// Separate database: your seeded dev.db is never touched.
const env = { ...process.env, DATABASE_URL: "file:./test.db", JWT_SECRET: "test-only-secret-".repeat(3), FIXED_CLOCK: "" };
const run = (cmd) => execSync(cmd, { stdio: "inherit", env });
for (const file of ["tests/commerce.test.ts", "tests/mcp.test.ts"]) {
  rmSync("prisma/test.db", { force: true });
  run("npx prisma db push --skip-generate");
  run(`node --import tsx --test ${file}`);
}
