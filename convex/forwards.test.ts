import { afterAll, beforeAll, expect, setSystemTime, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "./functions/schema";
import { api, internal } from "./functions/_generated/api";
import type { Doc } from "./functions/_generated/dataModel";
import crons from "./functions/crons";
import * as forwardFunctions from "./functions/forwards";

const glob = new Bun.Glob("**/*.{ts,js}");
const modules = Object.fromEntries([...glob.scanSync("functions")].filter(p => !p.endsWith(".d.ts")).map(p => ["./" + p, () => import("./functions/" + p)]));
const secret = "test-mail-secret";
const savedSecret = process.env.MAIL_SECRET;
const pair = { e: "x:tally-proof", m: "W000817" };
const day = 86400000;
const now = Date.parse("2026-12-03T10:00:00Z");
const example = {
  from: "reader@example.org",
  fromName: "Jane Reader",
  subject: "Fwd: Letter to Jane (reader@example.org)",
  text: [
    "This is my private note.",
    "",
    "From: Office <staff@warren.senate.gov>",
    "Date: Thu, 3 Dec 2026",
    "Subject: Reply to Jane Reader",
    "To: Jane Reader <reader@example.org>",
    "",
    "Dear Jane, our office supports keeping the clinics open.",
  ].join("\n"),
  officeFrom: "staff@warren.senate.gov",
  officeVerified: true,
};
const exampleHash = new Bun.CryptoHasher("sha256").update(example.text).digest("hex");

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
  for (const fromName of [null, 7, "x".repeat(201), "Jane\nReader"]) {
    expect((await post({ ...example, fromName })).status).toBe(400);
  }
  expect((await post({ ...example, originalSha256: "not a digest" })).status).toBe(400);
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
    expect((await forwards()).length).toBe(20);
    expect((await post({ ...example, from: "READER@example.org" })).status).toBe(429);
    expect((await post({ ...example, from: "another@example.org" })).status).toBe(204);
    setSystemTime(now + day);
    expect((await post()).status).toBe(204);
    expect((await forwards()).length).toBe(22);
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

test("approval validates the answer, publishes only it, and links a redacted private record", async () => {
  const { t, post, forwards } = setup();
  expect((await post()).status).toBe(204);
  const [forward] = await forwards();
  expect(forward).toMatchObject({ ...example, status: "pending", originalSha256: exampleHash });
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [] });
  const id = forward._id;
  for (const invalid of [{ text: " " }, { text: "x".repeat(2001) }, { text: "answer", e: "bad" }, { text: "answer", m: "bad" }]) {
    await expect(t.mutation(internal.forwards.approve, { id, ...pair, ...invalid })).rejects.toThrow();
  }
  expect(await forwards()).toHaveLength(1);
  const answer = "Our office supports keeping the clinics open.";
  await t.mutation(internal.forwards.approve, { id, ...pair, text: " " + answer + " " });
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [{ text: answer, day: expect.stringMatching(/^20\d{6}$/) }] });
  const rows = await forwards();
  expect(rows).toHaveLength(1);
  const [reviewed] = rows;
  expect(reviewed).toMatchObject({ status: "approved", _id: id, originalSha256: exampleHash });
  expectRedacted(reviewed, forward.receivedAt);
  if (reviewed.status !== "approved") throw new Error("Expected an approved record");
  expect(await t.run(ctx => ctx.db.get(reviewed.answerId))).toMatchObject({ ...pair, text: answer });
});

function expectRedacted(row: Doc<"forwards">, receivedAt: number) {
  expect(row).not.toHaveProperty("from");
  expect(row).not.toHaveProperty("fromName");
  expect(row).toMatchObject({
    subject: "Fwd: Letter to [name] ([email])",
    officeFrom: example.officeFrom, officeVerified: true, receivedAt, reviewedAt: expect.any(Number),
  });
  expect(row.text).toBe([
    "From: Office <staff@warren.senate.gov>",
    "Date: Thu, 3 Dec 2026",
    "Subject: Reply to [name] [name]",
    "",
    "Dear [name], our office supports keeping the clinics open.",
  ].join("\n"));
}

test("rejection retains a redacted private record without publishing an answer", async () => {
  const { t, post, forwards } = setup();
  const digestFromWorker = new Bun.CryptoHasher("sha256").update(example.text + "rest of long body").digest("hex");
  expect((await post({ ...example, originalSha256: digestFromWorker })).status).toBe(204);
  const [forward] = await forwards();
  expect(forward).toMatchObject({ originalSha256: digestFromWorker });
  await t.mutation(internal.forwards.reject, { id: forward._id });
  const rows = await forwards();
  expect(rows).toHaveLength(1);
  const [reviewed] = rows;
  expect(reviewed).toMatchObject({ status: "rejected", _id: forward._id, originalSha256: digestFromWorker });
  expect(reviewed).not.toHaveProperty("answerId");
  expectRedacted(reviewed, forward.receivedAt);
  expect(await t.query(api.tally.read, pair)).toEqual({ n: 0, answers: [] });
});

test("both moderation actions refuse an already-reviewed forward", async () => {
  const { t, post, forwards } = setup();
  for (const first of ["approve", "reject"] as const) {
    expect((await post()).status).toBe(204);
    const id = (await forwards()).at(-1)!._id;
    const approve = () => t.mutation(internal.forwards.approve, { id, ...pair, text: "The office replied." });
    const reject = () => t.mutation(internal.forwards.reject, { id });
    await (first === "approve" ? approve() : reject());
    await expect(approve()).rejects.toThrow("Forward no longer pending");
    await expect(reject()).rejects.toThrow("Forward no longer pending");
  }
  expect((await t.query(api.tally.read, pair)).answers).toEqual([
    { text: "The office replied.", day: expect.any(String) },
  ]);
});

test("can review pending rows created before name and digest were stored", async () => {
  const { t, forwards } = setup();
  const { fromName, ...old } = example;
  const id = await t.run(ctx => ctx.db.insert("forwards", { ...old, receivedAt: now, status: "pending" }));
  await t.mutation(internal.forwards.reject, { id });
  const [reviewed] = await forwards();
  expect(reviewed).toMatchObject({ status: "rejected", originalSha256: exampleHash });
  expect(reviewed).not.toHaveProperty("from");
  expect(reviewed.text).not.toContain(example.from);
});

test("registered cleanup leaves even an old pending forward intact", async () => {
  const { t, post, forwards } = setup();
  try {
    setSystemTime(now - 365 * day);
    expect((await post()).status).toBe(204);
    const pending = await forwards();
    setSystemTime(now);
    const jobs = Object.values(JSON.parse(crons.export())) as { name: string; args: [object] }[];
    for (const job of jobs) await t.mutation(job.name, job.args[0]);
    expect(await forwards()).toEqual(pending);
    expect(jobs.map(job => job.name)).not.toContain("forwards:expire");
    expect(forwardFunctions).not.toHaveProperty("expire");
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
