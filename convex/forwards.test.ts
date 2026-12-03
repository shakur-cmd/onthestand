import { afterAll, beforeAll, expect, setSystemTime, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "./functions/schema";
import { api, internal } from "./functions/_generated/api";
import crons from "./functions/crons";

const glob = new Bun.Glob("**/*.{ts,js}");
const modules = Object.fromEntries([...glob.scanSync("functions")].filter(p => !p.endsWith(".d.ts")).map(p => ["./" + p, () => import("./functions/" + p)]));
const secret = "test-mail-secret";
const savedSecret = process.env.MAIL_SECRET;
const pair = { e: "x:tally-proof", m: "W000817" };
const day = 86400000;
const now = Date.parse("2026-12-03T10:00:00Z");
const example = {
  from: "reader@example.org",
  subject: "Fwd: Your letter",
  text: "I am Jane Reader. This is my original message. My phone is 555-0101.",
  officeFrom: "staff@warren.senate.gov",
  officeVerified: true,
};

beforeAll(() => { process.env.MAIL_SECRET = secret; });
afterAll(() => {
  if (savedSecret === undefined) delete process.env.MAIL_SECRET;
  else process.env.MAIL_SECRET = savedSecret;
});

function setup() {
  const t = convexTest(schema, modules);
  const post = (payload: object = example, authorization: string | null = "Bearer " + secret) =>
    t.fetch("/mail/forward", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify(payload),
    });
  const forwards = () => t.run(ctx => ctx.db.query("forwards").collect());
  const newsletter = () => t.run(ctx => ctx.db.query("newsletter").collect());
  return { t, post, forwards, newsletter };
}

test("bad or missing auth is refused without storing anything or offering CORS", async () => {
  const { t, post, forwards, newsletter } = setup();
  for (const auth of [null, secret, "Bearer test-mail-secreu"]) {
    const response = await post(example, auth);
    expect(response.status).toBe(401);
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
  }
  const preflight = await t.fetch("/mail/forward", { method: "OPTIONS" });
  expect(preflight.ok).toBe(false);
  expect(await forwards()).toEqual([]);
  expect(await newsletter()).toEqual([]);
});

test("malformed and oversized input is refused", async () => {
  const { post, forwards, newsletter } = setup();
  expect((await post({ ...example, from: "not an email" })).status).toBe(400);
  expect((await post({ ...example, subject: "x".repeat(501) })).status).toBe(400);
  expect((await post({ ...example, text: "x".repeat(20001) })).status).toBe(400);
  expect((await post({ ...example, text: "x".repeat(130001) })).status).toBe(413);
  expect((await post({ ...example, officeFrom: "outside@example.com", officeVerified: true })).status).toBe(400);
  expect(await forwards()).toEqual([]);
  expect(await newsletter()).toEqual([]);
});

test("the 20-per-sender UTC-day cap survives moderation and resets the next day", async () => {
  const { t, post, forwards } = setup();
  try {
    setSystemTime(now);
    for (let i = 0; i < 20; i++) expect((await post()).status).toBe(204);
    await t.mutation(internal.forwards.reject, { id: (await forwards())[0]._id });
    expect((await forwards()).length).toBe(19);
    expect((await post({ ...example, from: "READER@example.org" })).status).toBe(429);
    expect((await post({ ...example, from: "another@example.org" })).status).toBe(204);
    setSystemTime(now + day);
    expect((await post()).status).toBe(204);
    expect((await forwards()).length).toBe(21);
  } finally {
    setSystemTime();
  }
});

test("newsletter addresses dedupe and forwarding again cannot undo an export", async () => {
  const { t, post, newsletter, forwards } = setup();
  expect((await post()).status).toBe(204);
  expect((await post({ ...example, from: "READER@example.org" })).status).toBe(204);
  expect(await newsletter()).toMatchObject([{ email: example.from, source: "forward", exported: false }]);
  const cursor = { cursor: null, numItems: 100 };
  expect((await t.query(internal.newsletter.unexported, { paginationOpts: cursor })).page).toEqual([example.from]);
  await t.mutation(internal.newsletter.markExported, { emails: [example.from, "missing@example.org"] });
  expect((await post()).status).toBe(204);
  expect((await forwards()).length).toBe(3);
  expect((await t.query(internal.newsletter.unexported, { paginationOpts: cursor })).page).toEqual([]);
  expect(await newsletter()).toMatchObject([{ email: example.from, exported: true }]);
});

test("approval validates edited text, publishes only it, and removes the private copy", async () => {
  const { t, post, forwards } = setup();
  expect((await post()).status).toBe(204);
  const [forward] = await forwards();
  expect(forward).toMatchObject({ ...example, status: "pending" });
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [] });
  const id = forward._id;
  for (const invalid of [{ text: " " }, { text: "x".repeat(2001) }, { text: "answer", e: "bad" }, { text: "answer", m: "bad" }]) {
    await expect(t.mutation(internal.forwards.approve, { id, ...pair, ...invalid })).rejects.toThrow();
  }
  expect(await forwards()).toHaveLength(1);
  const answer = "Our office supports keeping the clinics open.";
  await t.mutation(internal.forwards.approve, { id, ...pair, text: " " + answer + " " });
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [{ text: answer, day: expect.stringMatching(/^20\d{6}$/) }] });
  expect(await forwards()).toEqual([]);
});

test("registered cleanup deletes pending copies older than 30 days only", async () => {
  const { t, post, forwards, newsletter } = setup();
  try {
    setSystemTime(now - 30 * day - 1);
    expect((await post({ ...example, subject: "Old" })).status).toBe(204);
    setSystemTime(now - 30 * day);
    expect((await post({ ...example, subject: "At cutoff" })).status).toBe(204);
    setSystemTime(now);
    expect((await post({ ...example, subject: "New" })).status).toBe(204);
    const job = JSON.parse(crons.export())["expire pending forwards"];
    expect(job.schedule.type).toBe("hourly");
    await t.mutation(job.name, job.args[0]);
    expect((await forwards()).map(row => row.subject)).toEqual(["At cutoff", "New"]);
    expect(await newsletter()).toHaveLength(1);
  } finally {
    setSystemTime();
  }
});

test("no public Convex function can read or moderate the private tables", async () => {
  const { t, post } = setup();
  expect((await post()).status).toBe(204);
  // convex-test allows internal calls, so inspect registered visibility as well as the public response.
  const publicFunctions = [];
  for (const [path, load] of Object.entries(modules)) {
    if (path.startsWith("./_generated/")) continue;
    for (const [name, value] of Object.entries(await load())) {
      if ((value as { isPublic?: boolean } | null)?.isPublic) publicFunctions.push(path + ":" + name);
    }
  }
  expect(publicFunctions).toEqual(["./tally.ts:read"]);
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [] });
});
