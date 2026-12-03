import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const pair = { e: v.string(), m: v.string() };
export const ask = { ...pair, tone: v.string(), day: v.string(), state: v.string(), district: v.optional(v.number()) };
export const forward = {
  from: v.string(), subject: v.string(), text: v.string(),
  officeFrom: v.optional(v.string()), officeVerified: v.boolean(),
};
const limit = { hash: v.string(), day: v.string() };

export default defineSchema({
  asks: defineTable(ask),
  counters: defineTable({ ...pair, n: v.number() }).index("pair", ["e", "m"]),
  answers: defineTable({
    ...pair, text: v.string(), link: v.optional(v.string()), day: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved")),
  }).index("public", ["e", "m", "status"]),
  limits: defineTable(v.union(
    v.object({ ...limit, ...pair, kind: v.union(v.literal("ask"), v.literal("answer")) }),
    v.object({ ...limit, kind: v.literal("forward") }),
  )).index("daily", ["hash", "kind", "day"]).index("pair", ["hash", "kind", "e", "m"]),
  forwards: defineTable({
    ...forward, receivedAt: v.number(), status: v.literal("pending"),
  }).index("received", ["receivedAt"]),
  newsletter: defineTable({
    email: v.string(), addedAt: v.number(), source: v.literal("forward"), exported: v.boolean(),
  }).index("email", ["email"]).index("exported", ["exported"]),
});
