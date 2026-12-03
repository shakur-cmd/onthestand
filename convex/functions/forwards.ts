import { v } from "convex/values";
import { internalMutation, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { forward, pair } from "./schema";
import { replyText, utcDay, validPair } from "./reply";
import { anonymizeForward, redactPersonalDetails, sha256 } from "../../shared/mail";

async function reviewCopy(ctx: MutationCtx, id: Id<"forwards">) {
  const row = await ctx.db.get(id);
  if (row?.status !== "pending") throw new Error("Forward no longer pending");
  return {
    subject: redactPersonalDetails(row.subject, row),
    text: anonymizeForward(row),
    officeFrom: row.officeFrom, officeVerified: row.officeVerified, receivedAt: row.receivedAt,
    reviewedAt: Date.now(), originalSha256: row.originalSha256 ?? await sha256(row.text),
  };
}

export const receive = internalMutation({
  args: { hash: v.string(), ...forward },
  handler: async (ctx, { hash, ...entry }) => {
    const receivedAt = Date.now();
    const day = utcDay(receivedAt);
    const daily = await ctx.db.query("limits").withIndex("daily", q => q.eq("hash", hash).eq("kind", "forward").eq("day", day)).take(20);
    if (daily.length >= 20) return false;
    await ctx.db.insert("limits", { hash, day, kind: "forward" });
    const originalSha256 = entry.originalSha256 ?? await sha256(entry.text);
    await ctx.db.insert("forwards", { ...entry, originalSha256, receivedAt, status: "pending" });
    const email = entry.from;
    const existing = await ctx.db.query("newsletter").withIndex("email", q => q.eq("email", email)).unique();
    if (!existing) await ctx.db.insert("newsletter", { email, addedAt: receivedAt, source: "forward", exported: false });
    return true;
  },
});

export const approve = internalMutation({
  args: { id: v.id("forwards"), ...pair, text: v.string() },
  handler: async (ctx, { id, e, m, text }) => {
    const answer = replyText(text);
    if (!validPair(e, m) || !answer) throw new Error("Invalid question, member or answer");
    const copy = await reviewCopy(ctx, id);
    const answerId = await ctx.db.insert("answers", { e, m, text: answer, day: utcDay(), status: "approved" });
    await ctx.db.replace(id, { ...copy, status: "approved", answerId });
  },
});

export const reject = internalMutation({
  args: { id: v.id("forwards") },
  handler: async (ctx, { id }) => {
    await ctx.db.replace(id, { ...await reviewCopy(ctx, id), status: "rejected" });
  },
});
