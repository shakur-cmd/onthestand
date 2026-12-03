import { expect, test } from "bun:test";
import { count, plan } from "./forward-review";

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
