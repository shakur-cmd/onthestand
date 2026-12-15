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
// p330's Chrome keeps several sign-ins apart by profile; this is the one that owns the publication.
const profile = process.env.SUBSTACK_CHROME_PROFILE || "Profile 1";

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

// Any failure, not just a sign-out, must exit non-zero: the daily On the Stand job on p330 checks this
// unit and tells Shakur. The queue in Convex is kept either way.
try { await main(); } catch (e) {
  console.error(new Date().toISOString(), (e as Error).message);
  process.exitCode = 1;
}

async function main() {
  run(["git", "pull", "-q", "--ff-only"]);
  run(["bun", "install", "--frozen-lockfile"], root + "convex");
  const csv = run(["bun", "scripts/newsletter-export.ts", "--prod"]);
  // Random pick, so addresses Substack keeps refusing can't starve newer ones.
  const emails: string[] = csv.trim().split(/\r?\n/).slice(1).map(l => JSON.parse(l))
    .map(e => [Math.random(), e] as const).sort((a, b) => a[0] - b[0]).map(([, e]) => e).slice(0, MAX_PER_RUN);
  if (!emails.length) return console.log(new Date().toISOString(), "no new forwarders");

  Bun.spawnSync(["python3", cdpPy, "launch"], { stdout: "ignore", stderr: "ignore" });
  const tab = cdp(["new-tab", "https://onthestand.substack.com/publish/subscribers", "--chrome-profile", profile]).target_id;
  const confirmed: string[] = [];
  let failed = 0;
  let tabLeftOpen = false;
  try {
    let page = "";
    for (let i = 0; i < 20 && !/^\/publish\/subscribers$|^\/sign-in/.test(page); i++) {
      await Bun.sleep(1000);
      page = cdp(["eval", "--target", tab, "--expr", "location.pathname"]).value;
    }
    if (page !== "/publish/subscribers") throw new Error("Substack is signed out in the automation Chrome; sign in again");

    // One address per eval: the driver times out evals after 10 seconds, and a failure must not lose earlier confirmations.
    for (const email of emails) {
      const script = `(async () => {
        const email = ${JSON.stringify(email)};
        const post = (path, body) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const listed = async () => {
          const r = await post("/api/v1/subscriber-stats", { filters: { search: email }, limit: 100, offset: 0 });
          const j = r.ok ? await r.json().catch(() => ({})) : {};
          return !!j.subscribers?.some(s => s.user_email_address?.toLowerCase() === email && s.is_subscribed !== false);
        };
        // Already on the list (a retry, or Substack refusing a duplicate) counts as done, with no second welcome email.
        if (await listed()) return true;
        // sendEmail: Substack's welcome email tells them they joined and how to unsubscribe.
        await post("/api/v1/subscriber/add", { email, subscription: false, sendEmail: true });
        return await listed();
      })()`;
      try { if (cdp(["eval", "--target", tab], script).value === true) confirmed.push(email); else failed++; }
      catch { failed++; }
    }
  } finally {
    try { cdp(["close-tab", "--target", tab]); } catch { tabLeftOpen = true; }
    if (confirmed.length) run(["bunx", "--no-install", "convex", "run", "--prod", "--codegen", "disable", "--typecheck", "disable",
      "newsletter:markExported", JSON.stringify({ emails: confirmed })], root + "convex");
    console.log(new Date().toISOString(), `added ${confirmed.length}, failed ${failed}`);
  }
  if (failed) throw new Error(`${failed} reader(s) could not be added to Substack`);
  // After the export is saved, so a stuck tab can't cost a confirmed reader.
  if (tabLeftOpen) throw new Error("the subscriber page is still open in the automation Chrome; close it");
}
