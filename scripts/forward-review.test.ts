import { expect, test } from "bun:test";
import { count, plan, needsReview } from "./forward-review";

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
