// Daily: add people who forwarded an office reply to the On the Stand Substack list.
// Substack has no subscriber API and its signup form needs a captcha, so this makes the
// dashboard's own "Add subscribers" call inside the signed-in automation Chrome, reads the
// list back to confirm each address, and only then marks it exported in Convex.
// Never logs addresses. Usage: bun scripts/newsletter-sync.ts
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const cdpPy = process.env.HOME + "/Documents/CodeMyVibe/Business/agent-setup/lib/cdp.py";
const policy = ["--allowed-origin", "https://substack.com", "--allowed-origin", "https://onthestand.substack.com", "--account-label", "On the Stand Substack"];
const MAX_PER_RUN = 50;

function run(cmd: string[], cwd = root, stdin?: string) {
  const p = Bun.spawnSync(cmd, { cwd, stdin: stdin === undefined ? "ignore" : Buffer.from(stdin), stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`${cmd.slice(0, 3).join(" ")} failed (exit ${p.exitCode})`);
  return p.stdout.toString();
}
function cdp(args: string[], stdin?: string) {
  const out = JSON.parse(run(["python3", cdpPy, ...args, ...policy], root, stdin));
  if (!out.ok) throw new Error("automation browser: " + (out.error ?? "failed"));
  return out.result;
}
function notify(text: string) {
  Bun.spawnSync(["osascript", "-e", `display notification ${JSON.stringify(text)} with title "On the Stand newsletter"`]);
}

run(["git", "pull", "-q", "--ff-only"]);
run(["bun", "install", "--frozen-lockfile"], root + "convex");
const csv = run(["bun", "scripts/newsletter-export.ts", "--prod"]);
const emails = csv.trim().split(/\r?\n/).slice(1).map(l => JSON.parse(l)).slice(0, MAX_PER_RUN);
if (!emails.length) { console.log(new Date().toISOString(), "no new forwarders"); process.exit(0); }

Bun.spawnSync(["python3", cdpPy, "launch"], { stdout: "ignore", stderr: "ignore" });
const tab = cdp(["new-tab", "https://onthestand.substack.com/publish/subscribers"]).target_id;
try {
  let page = "";
  for (let i = 0; i < 20 && !/^\/publish\/subscribers$|^\/sign-in/.test(page); i++) {
    await Bun.sleep(1000);
    page = cdp(["eval", "--target", tab, "--expr", "location.pathname"]).value;
  }
  if (page !== "/publish/subscribers") {
    notify("Substack signed out. Sign in again in the automation Chrome; new readers are waiting.");
    throw new Error("Substack is signed out in the automation Chrome");
  }

  const script = `(async () => {
    const post = (path, body) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const confirmed = [];
    let failed = 0;
    for (const email of ${JSON.stringify(emails)}) {
      // sendEmail: Substack's welcome email tells them they joined and how to unsubscribe.
      const added = await post("/api/v1/subscriber/add", { email, subscription: false, sendEmail: true });
      if (!added.ok) { failed++; continue; }
      const found = await (await post("/api/v1/subscriber-stats", { filters: { search: email }, limit: 100, offset: 0 })).json();
      if (found.subscribers?.some(s => s.user_email_address?.toLowerCase() === email)) confirmed.push(email); else failed++;
    }
    return JSON.stringify({ confirmed, failed });
  })()`;
  const { confirmed, failed } = JSON.parse(cdp(["eval", "--target", tab], script).value);
  if (confirmed.length) run(["bunx", "--no-install", "convex", "run", "--prod", "--codegen", "disable", "--typecheck", "disable",
    "newsletter:markExported", JSON.stringify({ emails: confirmed })], root + "convex");
  console.log(new Date().toISOString(), `added ${confirmed.length}, failed ${failed}`);
  if (failed) { notify(`${failed} reader(s) could not be added to Substack; they stay queued for tomorrow.`); process.exitCode = 1; }
} finally {
  try { cdp(["close-tab", "--target", tab]); } catch {}
}
