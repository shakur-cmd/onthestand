import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import roster from "../../site/data/members.json";

const http = httpRouter();
const districts = new Map(roster.map(member => [member.id, member.chamber === "house" ? member.district : undefined]));
// A count is only for a voter's own member, so the state sent has to be that member's state.
const homeState = new Map(roster.map(member => [member.id, member.state]));
const states = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI".split(" "));
const tones = new Set(["agree", "disagree", "missed", "why", "ballot", "confirm", "chose", "abstain", "stand"]);

function validLink(link: unknown): link is string {
  if (typeof link !== "string" || link.length > 2000) return false;
  try {
    const url = new URL(link);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

for (const kind of ["ask", "answer"] as const) {
  const path = "/tally/" + kind;
  for (const method of ["OPTIONS", "POST"] as const) {
    http.route({ path, method, handler: httpAction(async (ctx, req) => {
      const origin = req.headers.get("origin") || "";
      if (origin !== "http://localhost:8731" && !/^https:\/\/(?:www\.)?onthestand\.org$/.test(origin)
        && !/^https:\/\/(?:[a-z0-9-]+\.)?where-they-stand-f6dbe6\.pages\.dev$/.test(origin)) return new Response(null, { status: 403 });
      const headers = {
        "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store",
      };
      if (method === "OPTIONS") return new Response(null, { status: 204, headers });
      const fail = (status: number) => new Response(null, { status, headers });
      let b;
      try {
        if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
        const body = await req.text();
        if (body.length > 16000) return fail(413);
        b = JSON.parse(body);
      } catch { return fail(400); }
      if (!b || typeof b.e !== "string" || b.e.length > 120 ||
          !/^(?:[sh][1-9]\d{0,2}-[1-9]\d{0,4}|[ix]:[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(b.e) ||
          typeof b.m !== "string" || !/^[A-Z]\d{6}$/.test(b.m)) return fail(400);
      if (kind === "ask") {
        if (Object.keys(b).some(key => !["e", "m", "tone", "day", "state", "district"].includes(key)) ||
            !tones.has(b.tone) || !states.has(b.state) || typeof b.day !== "string" || !/^20\d{6}$/.test(b.day) ||
            (b.district !== undefined && (!Number.isInteger(b.district) || b.district < 0 || b.district > 52)) ||
            (b.e.startsWith("s") && b.district !== undefined) || (b.e.startsWith("h") && b.district === undefined)) return fail(400);
        if (!districts.has(b.m) || b.district !== districts.get(b.m) || b.state !== homeState.get(b.m)) return fail(400);
        const date = b.day.replace(/^(....)(..)(..)$/, "$1-$2-$3");
        const ms = Date.parse(date);
        if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date || ms > Date.now() + 86400000) return fail(400);
      } else {
        if (Object.keys(b).some(key => !["e", "m", "text", "link"].includes(key)) ||
            typeof b.text !== "string" || !b.text.trim() || b.text.length > 2000 ||
            (b.link !== undefined && !validLink(b.link))) return fail(400);
        b.text = b.text.trim();
      }
      // Use Convex's client metadata so caller-controlled forwarding headers cannot reset the limit.
      const { ip } = await ctx.meta.getRequestMetadata();
      const salt = process.env.TALLY_IP_SALT;
      if (!ip || !salt) return fail(503);
      const encode = new TextEncoder();
      const key = await crypto.subtle.importKey("raw", encode.encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const digest = await crypto.subtle.sign("HMAC", key, encode.encode(ip));
      const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, "0")).join("");
      const result = await ctx.runMutation(internal.tally.record, { hash, entry: { ...b, kind } });
      return result ? Response.json(result, { headers }) : fail(429);
    }) });
  }
}
export default http;
