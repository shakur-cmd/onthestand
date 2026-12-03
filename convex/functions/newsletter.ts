import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

export const unexported = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const { page, isDone, continueCursor } = await ctx.db.query("newsletter")
      .withIndex("exported", q => q.eq("exported", false)).paginate(paginationOpts);
    return { page: page.map(row => row.email), isDone, continueCursor };
  },
});

export const markExported = internalMutation({
  args: { emails: v.array(v.string()) },
  handler: async (ctx, { emails }) => {
    if (emails.length > 500) throw new Error("Mark no more than 500 emails per batch");
    for (const email of new Set(emails)) {
      const row = await ctx.db.query("newsletter").withIndex("email", q => q.eq("email", email)).unique();
      if (row && !row.exported) await ctx.db.patch(row._id, { exported: true });
    }
  },
});
