import { anonymizeForward, redactPersonalDetails } from "../shared/mail";
import { fileURLToPath } from "node:url";
import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { validPair, replyText } from "../convex/functions/reply";
import { join } from "node:path";

const prefix = "wts-forward-";
const start = Date.parse("2026-12-03T05:00:00Z"); // Midnight in New York.
const end = start + 28 * 86400000;
type Forward = {
  _id: string; status: string; receivedAt: number; reviewedAt?: number;
  subject: string; text: string; from: string; fromName?: string;
  officeFrom?: string; officeVerified: boolean;
};
// Git hooks export GIT_DIR and friends. Inherited, they point git at this repo
// instead of the stages map, so drop them for every git call here.
export const gitEnv = () => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))),
  GIT_TERMINAL_PROMPT: "0",
});
const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function count(asks: { _creationTime: number }[], forwards: Forward[]) {
  const inside = (t: number) => t >= start && t < end;
  return {
    asks: asks.filter(a => inside(a._creationTime)).length,
    forwards: forwards.filter(f => f.status === "approved" && inside(f.reviewedAt ?? 0)).length,
  };
}

type Proposal = { e: string; m: string; text: string };
const proposalHash = (p: Proposal) => createHash("sha256").update(JSON.stringify([p.e, p.m, p.text])).digest("hex");

export function plan<T extends { id: string }>(now: T[], forwards: Forward[], proposals: Record<string, Proposal> = {}) {
  const previews = new Map<string, string>();
  const cards = forwards.filter(f => f.status === "pending").map(f => {
    if (!/^[a-z0-9]+$/.test(f._id)) throw new Error("Invalid forward ID");
    const id = prefix + f._id;
    const filename = id + ".html";
    const subject = redactPersonalDetails(f.subject, f);
    const p = proposals[f._id];
    const approved = p && typeof p.text === "string" && validPair(p.e, p.m) && replyText(p.text) === p.text && redactPersonalDetails(p.text, f) === p.text ? p : undefined;
    const proposed = approved
      ? `<h2>Exact proposed public answer</h2><p>Issue ${escape(approved.e)} · Member ${escape(approved.m)}</p><pre>${escape(approved.text)}</pre>`
      : "<p>No public answer proposed yet.</p>";
    previews.set(filename, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Office reply review</title><style>body{font:1rem system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style><h1>${escape(subject)}</h1><p>${f.officeVerified ? "Recognized congressional domain, not proof of sender" : "Congressional domain not recognized"}</p>${proposed}<h2>Forwarded reply</h2><pre>${escape(anonymizeForward(f))}</pre></html>\n`);
    return {
      id, idea: "wts", kind: "decide", text: "Publish this On the Stand reply?",
      context: "A reader forwarded this reply for publication on On the Stand. Read the private preview and approve only if the office and issue are clear and the reply can be published without personal details.",
      options: [...(approved ? ["Approve"] : []), "Reject: office or issue unclear", "Reject: not suitable to publish"],
      agentDo: `${approved ? `For Approve run bun scripts/forward-review.ts approve ${f._id} ${proposalHash(approved)} from onthestand. This calls forwards:approve on production with the exact reviewed proposal. Do not write or edit a proposal in response to a tap. ` : ""}For either Reject option run bunx --no-install convex run --prod forwards:reject with JSON {id:"${f._id}"} from onthestand/convex, and record the chosen reason in decided. After success run bun scripts/forward-review.ts sync from onthestand, then finish the normal Now commit/push/publish flow from agent-setup main. Do not send a message.`,
      see: "see/" + filename, asked: new Date(f.receivedAt).toISOString().slice(0, 10),
    };
  });
  return { now: [...now.filter(x => !x.id.startsWith(prefix)), ...cards], previews };
}

function table<T>(name: string, strict = false): T[] {
  const limit = 10000;
  const p = Bun.spawnSync(["bunx", "--no-install", "convex", "data", name, "--prod", "--limit", String(limit), "--format", "json"], {
    cwd: fileURLToPath(new URL("../convex/", import.meta.url)), stdout: "pipe", stderr: "pipe",
  });
  if (p.exitCode !== 0) throw new Error(`Could not read production ${name}`);
  const output = p.stdout.toString().trim();
  if (!output && p.stderr.toString().trim() === "There are no documents in this table.") return [];
  if (strict && p.stderr.toString().trim()) throw new Error("Uncertain production read");
  const rows = JSON.parse(output);
  if (!Array.isArray(rows) || rows.length >= limit) throw new Error(`Incomplete ${name} read; no changes made`);
  return rows;
}

function proposals(): Record<string, Proposal> {
  const path = join(process.env.HOME!, "Library/Application Support/onthestand/forward-proposals.json");
  return Bun.file(path).size ? JSON.parse(readFileSync(path, "utf8")) : {};
}

// T3 treats every nonzero exit as a skip. On uncertainty let the agent diagnose it.
export function needsReview(read: () => { status: string }[], now: { id: string }[], files: string[]) {
  try {
    return now.some(card => card.id.startsWith(prefix)) || files.some(name => name.startsWith(prefix)) ||
      read().some(row => row.status !== "approved" && row.status !== "rejected");
  } catch {
    return true;
  }
}

// publish.sh uses origin/main plus the local private previews. Keep those files
// until a removal reaches main, even if a sync or push was interrupted.
function currentCards(map: string): { id: string; see?: string }[] {
  function git(...args: string[]) {
    const p = Bun.spawnSync(["git", ...args], { cwd: map, env: gitEnv() });
    if (p.exitCode !== 0) throw Error("Cannot verify stages map");
    return p.stdout.toString().trim();
  }
  const head = git("rev-parse", "HEAD");
  if (git("branch", "--show-current") !== "main" ||
      git("ls-remote", "--exit-code", "origin", "refs/heads/main").split("\t")[0] !== head ||
      git("status", "--porcelain", "--", "data.json")) throw Error("Stages map needs reconciliation");
  const { now } = JSON.parse(git("show", head + ":data.json"));
  if (!Array.isArray(now)) throw Error("Invalid stages map");
  return now;
}

export function gate(map: string, read: () => { status: string }[]) {
  try {
    return needsReview(read, currentCards(map), readdirSync(join(map, "see")));
  } catch {
    return true;
  }
}

export function cleanPreviews(map: string, keep: Map<string, string>) {
  const see = join(map, "see");
  const stale = readdirSync(see).filter(name => /^wts-forward-[a-z0-9]+\.html$/.test(name) && !keep.has(name));
  if (!stale.length) return;
  const cards = currentCards(map);
  for (const name of stale) {
    if (!cards.some(c => c.see === "see/" + name || c.id + ".html" === name)) unlinkSync(join(see, name));
  }
}

if (import.meta.main) {
  const [command, id, hash] = Bun.argv.slice(2);
  if (command === "gate") {
    const map = join(process.env.HOME!, "Documents/CodeMyVibe/Projects/stages-map");
    console.log(gate(map, () => table<Forward>("forwards", true)) ? "run" : "skip");
  } else if (command === "count") {
    console.log({ start: "2026-12-03", endExclusive: "2026-12-31", ...count(table("asks"), table("forwards")), targets: { asks: 50, forwards: 10 } });
  } else if (command === "check" && id) {
    const live = table<Forward>("forwards").find(f => f._id === id);
    if (!live || live.status === "pending") throw new Error("Expected a reviewed test forward");
    if (plan([], [live]).now.length || plan([], [{ ...live, status: "pending", from: "" }]).previews.size !== 1)
      throw new Error("Live record reconciliation failed");
    console.log(`Live ${live.status} test forward omitted; replay as pending creates one preview (no writes).`);
  } else if (command === "approve" && id && hash) {
    const proposal = proposals()[id];
    const row = table<Forward>("forwards").find(f => f._id === id && f.status === "pending");
    if (!row || !proposal || proposalHash(proposal) !== hash ||
        !plan([], [row], { [id]: proposal }).now[0].options.includes("Approve"))
      throw new Error("Forward or approved proposal changed; refresh the Now card");
    const { e, m, text } = proposal;
    const p = Bun.spawnSync(["bunx", "--no-install", "convex", "run", "--prod", "forwards:approve", JSON.stringify({ id, e, m, text })], {
      cwd: fileURLToPath(new URL("../convex/", import.meta.url)), stdout: "ignore", stderr: "ignore",
    });
    if (p.exitCode !== 0) throw new Error("Convex approval failed");
    console.log("Approved exact reviewed proposal.");
  } else if (command === "sync") {
    const forwards = table<Forward>("forwards");
    // The stages map is its own repo since 2026-12-09 (Projects/stages-map, on the Extreme SSD).
    const repo = join(process.env.HOME!, "Documents/CodeMyVibe/Projects/stages-map");
    const map = repo;
    const file = join(map, "data.json");
    const original = readFileSync(file, "utf8");
    const data = JSON.parse(original);
    const result = plan(data.now ?? [], forwards, proposals());
    const see = join(map, "see");
    const exclusion = "see/wts-forward-*";
    const git = Bun.spawnSync(["git", "check-ignore", "-q", exclusion.replace("*", "check.html")], { cwd: repo, env: gitEnv() });
    if (git.exitCode !== 0 || [...result.previews.keys()].some(name =>
      Bun.spawnSync(["git", "check-ignore", "-q", "see/" + name], { cwd: repo, env: gitEnv() }).exitCode !== 0)) throw new Error(`Add ${exclusion} to the stages-map repo's local Git excludes before syncing`);
    if (result.previews.size) {
      // Pages also serves production files on per-deployment aliases.
      const domain = "stages-map-0f3d5a.pages.dev";
      for (const host of [domain, `00000000.${domain}`]) {
        const response = await fetch(`https://${host}/see/wts-forward-check.html`, { redirect: "manual" });
        await response.body?.cancel();
        const location = response.headers.get("location");
        if (response.status !== 302 || !location ||
            !/^https:\/\/[^/]+\.cloudflareaccess\.com\/cdn-cgi\/access\/login\//.test(location))
          throw new Error("Private preview path is not protected by Cloudflare Access");
      }
    }
    mkdirSync(see, { recursive: true });
    if (readFileSync(file, "utf8") !== original) throw new Error("Now changed during sync; rerun");
    for (const [name, html] of result.previews) writeFileSync(join(see, name), html, { mode: 0o600 });
    if (JSON.stringify(data.now) !== JSON.stringify(result.now)) {
      const tmp = file + "." + process.pid;
      writeFileSync(tmp, JSON.stringify({ ...data, now: result.now, updated: new Date().toISOString() }, null, 2) + "\n");
      renameSync(tmp, file);
    } else {
      cleanPreviews(map, result.previews);
    }
    console.log(`${result.previews.size} pending forward cards`);
  } else {
    throw new Error("Usage: bun scripts/forward-review.ts count|sync|check TEST_FORWARD_ID");
  }
}
