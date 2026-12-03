import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import { ask, pair } from "./schema";
import { internal } from "./_generated/api";

const retention = 2 * 86400000;

export const read = query({
  args: pair,
  handler: async (ctx, { e, m }) => {
    const counter = await ctx.db.query("counters").withIndex("pair", q => q.eq("e", e).eq("m", m)).unique();
    const answers = await ctx.db.query("answers").withIndex("public", q => q.eq("e", e).eq("m", m).eq("status", "approved")).order("desc").take(30);
    return { n: counter?.n ?? 0, answers: answers.map(({ text, link, day }) => ({ text, link, day })) };
  },
});

export const record = internalMutation({
  args: {
    hash: v.string(),
    entry: v.union(v.object({ kind: v.literal("ask"), ...ask }), v.object({
      kind: v.literal("answer"), ...pair, text: v.string(), link: v.optional(v.string()),
    })),
  },
  handler: async (ctx, { hash, entry }) => {
    const { kind, e, m } = entry;
    const day = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    const daily = await ctx.db.query("limits").withIndex("daily", q => q.eq("hash", hash).eq("kind", kind).eq("day", day)).take(kind === "ask" ? 30 : 5);
    if (kind === "ask") {
      const counter = await ctx.db.query("counters").withIndex("pair", q => q.eq("e", e).eq("m", m)).unique();
      const prior = await ctx.db.query("limits").withIndex("pair", q => q.eq("hash", hash).eq("kind", kind).eq("e", e).eq("m", m).gte("_creationTime", Date.now() - retention)).first();
      if (prior) return { n: counter?.n ?? 0 };
      if (daily.length >= 30) return null;
      const { kind: _, ...askFields } = entry;
      const n = (counter?.n ?? 0) + 1;
      await ctx.db.insert("asks", askFields);
      if (counter) await ctx.db.patch(counter._id, { n });
      else await ctx.db.insert("counters", { e, m, n });
      await ctx.db.insert("limits", { hash, day, kind, e, m });
      return { n };
    }
    if (daily.length >= 5) return null;
    const { kind: _, ...answerFields } = entry;
    await ctx.db.insert("answers", { ...answerFields, day, status: "pending" });
    await ctx.db.insert("limits", { hash, day, kind, e, m });
    return { pending: true };
  },
});

export const expire = internalMutation({
  args: {},
  handler: async ctx => {
    const old = await ctx.db.query("limits").withIndex("by_creation_time", q => q.lt("_creationTime", Date.now() - retention)).take(500);
    for (const row of old) await ctx.db.delete(row._id);
    if (old.length === 500) await ctx.scheduler.runAfter(0, internal.tally.expire, {});
  },
});
