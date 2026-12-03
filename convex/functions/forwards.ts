import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { forward, pair } from "./schema";
import { replyText, utcDay, validPair } from "./reply";

const retention = 30 * 86400000;

export const receive = internalMutation({
  args: { hash: v.string(), ...forward },
  handler: async (ctx, { hash, ...entry }) => {
    const receivedAt = Date.now();
    const day = utcDay(receivedAt);
    const daily = await ctx.db.query("limits").withIndex("daily", q => q.eq("hash", hash).eq("kind", "forward").eq("day", day)).take(20);
    if (daily.length >= 20) return false;
    await ctx.db.insert("limits", { hash, day, kind: "forward" });
    await ctx.db.insert("forwards", { ...entry, receivedAt, status: "pending" });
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
    if (!await ctx.db.get(id)) throw new Error("Forward no longer pending");
    await ctx.db.insert("answers", { e, m, text: answer, day: utcDay(), status: "approved" });
    await ctx.db.delete(id);
  },
});

export const reject = internalMutation({
  args: { id: v.id("forwards") },
  handler: async (ctx, { id }) => { await ctx.db.delete(id); },
});

export const expire = internalMutation({
  args: {},
  handler: async ctx => {
    const expired = await ctx.db.query("forwards").withIndex("received", q => q.lt("receivedAt", Date.now() - retention)).take(100);
    for (const row of expired) await ctx.db.delete(row._id);
    if (expired.length === 100) await ctx.scheduler.runAfter(0, internal.forwards.expire, {});
  },
});
