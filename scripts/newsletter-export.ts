import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../convex/", import.meta.url));
const flags = Bun.argv.slice(2);
if (flags.length && !(flags.length === 1 && flags[0] === "--prod") &&
    !(flags.length === 2 && flags[0] === "--deployment" && !flags[1].startsWith("-"))) {
  console.error("Usage: bun scripts/newsletter-export.ts [--prod | --deployment NAME]");
  process.exit(1);
}

const emails: string[] = [];
let cursor: string | null = null;
for (;;) {
  const run = Bun.spawn([
    "bunx", "--no-install", "convex", "run", "--codegen", "disable", "--typecheck", "disable",
    ...flags, "newsletter:unexported", JSON.stringify({ paginationOpts: { cursor, numItems: 500 } }),
  ], { cwd, stdout: "pipe", stderr: "ignore" });
  const output = await new Response(run.stdout).text();
  if (await run.exited !== 0) throw new Error("Convex export query failed. Check CLI login, deployment and installed dependencies.");
  const page: { page: string[]; isDone: boolean; continueCursor: string } = JSON.parse(output);
  emails.push(...page.page);
  if (page.isDone) break;
  cursor = page.continueCursor;
}

const csv = emails.map(email => '"' + email.replaceAll('"', '""') + '"');
process.stdout.write(["email", ...csv].join("\r\n") + "\r\n");
