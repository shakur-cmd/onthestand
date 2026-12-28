import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { count, plan, needsReview, gate, cleanPreviews, gitEnv } from "./forward-review";

const pending = {
  _id: "test", status: "pending", receivedAt: Date.parse("2026-12-03T05:00:00Z"),
  subject: "Reply", from: "reader@example.com", fromName: "Jane Reader", officeVerified: true,
  text: "We support the bill. <script>alert(1)</script> Jane Reader reader@example.com",
};
test("sync replaces only its cards, keeps email out of Git data and escapes the private preview", () => {
  const other = { id: "unrelated" };
  const result = plan([other, { id: "wts-forward-old" }], [pending]);
  expect(result.now.map(x => x.id)).toEqual(["unrelated", "wts-forward-test"]);
  expect(JSON.stringify(result.now)).not.toContain("We support");
  const html = result.previews.get("wts-forward-test.html")!;
  expect(html).toContain("We support the bill.");
  expect(html).not.toMatch(/<script>|reader@example\.com|Jane Reader/);
  expect(plan(result.now, [{ ...pending, status: "rejected" }]).now).toEqual([other]);
});
test("public ask events and approved forwards count only in the four-week window", () => {
  const start = pending.receivedAt;
  const end = start + 28 * 86400000;
  expect(count([
    { _creationTime: start - 1 }, { _creationTime: start }, { _creationTime: end - 1 }, { _creationTime: end },
  ], [
    pending,
    { ...pending, status: "approved", reviewedAt: start },
    { ...pending, status: "approved", reviewedAt: end },
  ])).toEqual({ asks: 2, forwards: 1 });
});
test("approval requires an exact, viewable proposal and rejects obvious PII", () => {
  const e = "h119-1", m = "A000001";
  expect(plan([], [pending]).now[0].options).not.toContain("Approve");
  expect(plan([], [pending], { test: { e, m, text: "Jane Reader" } }).now[0].options).not.toContain("Approve");
  const version = (text: string) => plan([], [pending], { test: { e, m, text } });
  const first = version("We support the bill.");
  expect(first.now[0].options).toContain("Approve");
  expect(first.previews.get("wts-forward-test.html")).toContain("Exact proposed public answer");
  expect(first.now[0].agentDo).not.toBe(version("We oppose the bill.").now[0].agentDo);
});

test("gate skips only a verified empty queue with no cards or previews to reconcile", () => {
  const read = () => [{status:"approved"}];
  expect(needsReview(read, [{id:"other"}], [])).toBe(false);
  expect(needsReview(() => [pending], [], [])).toBe(true);
  expect(needsReview(read, [{id:"wts-forward-old"}], [])).toBe(true);
  expect(needsReview(read, [], ["wts-forward-old.html"])).toBe(true);
  expect(needsReview(() => {throw Error("offline")}, [], [])).toBe(true);
  expect(needsReview(() => [{status:"unknown"}], [], [])).toBe(true);
});

test("a stale checkout or interrupted removal never hides work or drops a published preview", () => {
  const map = mkdtempSync(join(tmpdir(), "review-"));
  const git = (...args: string[]) => {
    const p = Bun.spawnSync(["git", ...args], { cwd: map, env: gitEnv() });
    if (p.exitCode) throw Error(p.stderr.toString());
  };
  // A pre-push hook in a linked worktree exports GIT_DIR. Point it at a decoy:
  // a git call that inherits it would rewrite the decoy, not the temp map.
  const decoy = join(map, "decoy");
  for (const args of [["init", "-q", decoy], ["-C", decoy, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-q", "--allow-empty", "-m", "x"],
    ["-C", decoy, "worktree", "add", "-q", join(map, "decoy-wt"), "-b", "side"]]) Bun.spawnSync(["git", ...args], { env: gitEnv() });
  const hookDir = process.env.GIT_DIR;
  process.env.GIT_DIR = join(decoy, ".git", "worktrees", "decoy-wt");
  try {
    const file = join(map, "data.json");
    const name = "wts-forward-test.html";
    const preview = join(map, "see", name);
    mkdirSync(join(map, "see"));
    git("init", "-q", "-b", "main");
    git("init", "-q", "--bare", "remote");
    git("remote", "add", "origin", "./remote");
    const commit = (now: object[]) => {
      writeFileSync(file, JSON.stringify({now}));
      git("add", "data.json");
      git("-c", "core.hooksPath=/dev/null", "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-qm", "map");
    };
    commit([]);
    git("-c", "core.hooksPath=/dev/null", "push", "-q", "origin", "main");
    expect(gate(map, () => [])).toBe(false);
    writeFileSync(file, '{"now":[],"updated":"local"}');
    expect(gate(map, () => [])).toBe(true);
    commit([{id:"wts-forward-test", see:"see/" + name}]);
    git("-c", "core.hooksPath=/dev/null", "push", "-q", "origin", "main");
    git("reset", "-q", "--hard", "HEAD~1");
    expect(gate(map, () => [])).toBe(true);
    git("reset", "-q", "--hard", "origin/main");
    writeFileSync(preview, "private");
    writeFileSync(file, '{"now":[]}');
    expect(gate(map, () => [])).toBe(true);
    expect(() => cleanPreviews(map, new Map())).toThrow();
    expect(existsSync(preview)).toBe(true);
    commit([]);
    expect(() => cleanPreviews(map, new Map())).toThrow();
    expect(existsSync(preview)).toBe(true);
    git("-c", "core.hooksPath=/dev/null", "push", "-q", "origin", "main");
    cleanPreviews(map, new Map());
    expect(existsSync(preview)).toBe(false);
    expect(gate(map, () => [])).toBe(false);
    git("remote", "remove", "origin");
    expect(gate(map, () => [])).toBe(true);
    const bare = Bun.spawnSync(["git", "-C", decoy, "config", "core.bare"], { env: gitEnv() });
    expect(bare.stdout.toString().trim()).toBe("false");
  } finally {
    if (hookDir === undefined) delete process.env.GIT_DIR; else process.env.GIT_DIR = hookDir;
    rmSync(map, { recursive: true, force: true });
  }
});

test("scheduled gate never exposes CLI output or skips on an incomplete read", () => {
  const home = mkdtempSync(join(tmpdir(), "forward-gate-"));
  try {
    const map = join(home, "Documents/CodeMyVibe/Projects/stages-map");
    mkdirSync(join(map, "see"), { recursive: true });
    // Keep both external reads inside this fixture, including the remote HEAD check.
    writeFileSync(join(home, "git"), `#!/bin/sh
case "$1" in
  rev-parse|ls-remote) echo fixture ;;
  branch) echo main ;;
  status) ;;
  show) echo '{"now":[]}' ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 });
    writeFileSync(join(home, "bunx"), `#!/bin/sh
printf '%s' "$ROWS"
printf '%s' "$NOTICE" >&2
exit "$CODE"
`, { mode: 0o700 });
    const check = (ROWS: string, NOTICE = "", CODE = "0") => {
      const p = Bun.spawnSync([process.execPath, import.meta.dir + "/forward-review.ts", "gate"], {
        env: { HOME: home, PATH: home, ROWS, NOTICE, CODE },
      });
      expect(p.stderr.toString()).toBe("");
      expect(p.exitCode).toBe(0);
      return p.stdout.toString().trim();
    };
    expect(check("[]")).toBe("skip");
    expect(check("", "There are no documents in this table.")).toBe("skip");
    expect(check('[{"status":"pending","text":"private fixture"}]')).toBe("run");
    expect(check("private fixture")).toBe("run");
    expect(check("[]", "private fixture", "1")).toBe("run");
    expect(check("[]", "partial result")).toBe("run");
    expect(check(JSON.stringify(Array(10000).fill(0)))).toBe("run");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
