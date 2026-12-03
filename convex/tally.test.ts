import { test, expect, setSystemTime } from "bun:test";
import { convexTest } from "convex-test";
import schema from "./functions/schema";
import { api, internal } from "./functions/_generated/api";

const glob = new Bun.Glob("**/*.{ts,js}");
const modules = Object.fromEntries([...glob.scanSync("functions")].filter(p => !p.endsWith(".d.ts")).map(p => ["./" + p, () => import("./functions/" + p)]));
const pair = { e: "x:tally-proof", m: "W000817" };
const ask = { ...pair, kind: "ask" as const, tone: "ballot", day: "20261202", state: "MA" };
const answer = { ...pair, kind: "answer" as const, text: "A test reply." };

test("duplicates are idempotent and the daily count cap applies across records", async () => {
  const t = convexTest(schema, modules);
  const record = (entry: typeof ask, hash = "same-ip") => t.mutation(internal.tally.record, { hash, entry });
  expect(await Promise.all([record(ask), record(ask)])).toEqual([{ n: 1 }, { n: 1 }]);
  for (let i = 0; i < 29; i++) expect(await record({ ...ask, e: "s119-" + (i + 1) })).toEqual({ n: 1 });
  expect(await record({ ...ask, e: "s119-30" })).toBeNull();
  expect(await record(ask, "other-ip")).toEqual({ n: 2 });
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 2, answers: [] });
  await t.run(async ctx => {
    const saved = await ctx.db.query("asks").first();
    expect(saved).not.toHaveProperty("hash");
    expect(saved).not.toHaveProperty("ip");
  });
});

test("answers have a separate cap and only approved ones can be read", async () => {
  const t = convexTest(schema, modules);
  for (let i = 0; i < 6; i++) expect(await t.mutation(internal.tally.record, { hash: "same-ip", entry: answer })).toEqual(i < 5 ? { pending: true } : null);
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [] });
  await t.run(async ctx => {
    const first = (await ctx.db.query("answers").first())!;
    await ctx.db.patch(first._id, { status: "approved" });
  });
  const { answers } = await t.query(api.tally.read, pair);
  expect(answers).toHaveLength(1);
  expect(answers[0].text).toBe(answer.text);
  expect(answers[0]).not.toHaveProperty("status");
});

test("expired hashes are deleted without deleting counted asks", async () => {
  const t = convexTest(schema, modules);
  const now = Date.now();
  try {
    setSystemTime(now - 3 * 86400000);
    await t.mutation(internal.tally.record, { hash: "old-ip", entry: ask });
    setSystemTime(now);
    await t.mutation(internal.tally.record, { hash: "new-ip", entry: ask });
    await t.mutation(internal.tally.expire, {});
    const remaining = await t.run(ctx => ctx.db.query("limits").collect());
    expect(remaining.map(row => row.hash)).toEqual(["new-ip"]);
    expect(await t.query(api.tally.read, pair)).toEqual({ n: 2, answers: [] });
  } finally {
    setSystemTime();
  }
});
