import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const pair = { e: v.string(), m: v.string() };
export const ask = { ...pair, tone: v.string(), day: v.string(), state: v.string(), district: v.optional(v.number()) };

export default defineSchema({
  asks: defineTable(ask),
  counters: defineTable({ ...pair, n: v.number() }).index("pair", ["e", "m"]),
  answers: defineTable({
    ...pair, text: v.string(), link: v.optional(v.string()), day: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved")),
  }).index("public", ["e", "m", "status"]),
  limits: defineTable({
    hash: v.string(), day: v.string(), kind: v.union(v.literal("ask"), v.literal("answer")),
    e: v.string(), m: v.string(),
  }).index("daily", ["hash", "kind", "day"]).index("pair", ["hash", "kind", "e", "m"]),
});
