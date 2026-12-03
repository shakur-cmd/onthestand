import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { replyText, validPair } from "./reply";
import { emailAddress, MAX_FORWARD_TEXT, MAX_FROM_NAME, MAX_SUBJECT, officeDomain } from "../../shared/mail";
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
      if (!b || !validPair(b.e, b.m)) return fail(400);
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
        const text = replyText(b.text);
        if (Object.keys(b).some(key => !["e", "m", "text", "link"].includes(key)) ||
            !text || (b.link !== undefined && !validLink(b.link))) return fail(400);
        b.text = text;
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

http.route({ path: "/mail/forward", method: "POST", handler: httpAction(async (ctx, req) => {
  const fail = (status: number) => new Response(null, { status });
  const secret = process.env.MAIL_SECRET;
  if (!secret) return fail(503);
  const token = req.headers.get("authorization")?.match(/^Bearer (\S{1,512})$/i)?.[1];
  if (!token) return fail(401);
  const encode = new TextEncoder();
  const hmac = { name: "HMAC", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("raw", encode.encode(secret), hmac, false, ["sign", "verify"]);
  // Native verification compares fixed-size tags without a content-dependent early exit.
  const tag = await crypto.subtle.sign("HMAC", key, encode.encode("mail:bearer:" + secret));
  if (!await crypto.subtle.verify("HMAC", key, tag, encode.encode("mail:bearer:" + token))) return fail(401);

  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  let b;
  try {
    const body = await req.text();
    if (body.length > 128_000) return fail(413);
    b = JSON.parse(body);
  } catch { return fail(400); }
  if (!b || typeof b !== "object" || Object.keys(b).some(key => !["from", "fromName", "subject", "text", "officeFrom", "officeVerified", "originalSha256"].includes(key))) return fail(400);
  const from = emailAddress(b.from);
  const officeFrom = emailAddress(b.officeFrom);
  if (!from || (b.officeFrom !== undefined && !officeFrom) || b.officeVerified !== officeDomain(officeFrom) ||
      (b.fromName !== undefined && (typeof b.fromName !== "string" || b.fromName.length > MAX_FROM_NAME || /[\x00-\x1f\x7f]/.test(b.fromName))) ||
      (b.originalSha256 !== undefined && (typeof b.originalSha256 !== "string" || !/^[a-f0-9]{64}$/.test(b.originalSha256))) ||
      typeof b.subject !== "string" || b.subject.length > MAX_SUBJECT ||
      typeof b.text !== "string" || b.text.length > MAX_FORWARD_TEXT || !b.text.trim()) return fail(400);

  const digest = await crypto.subtle.sign("HMAC", key, encode.encode("mail:sender:" + from));
  const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, "0")).join("");
  const received = await ctx.runMutation(internal.forwards.receive, {
    hash, from, fromName: b.fromName?.trim() || undefined, subject: b.subject, text: b.text,
    officeFrom, officeVerified: b.officeVerified, originalSha256: b.originalSha256,
  });
  return fail(received ? 204 : 429);
}) });
export default http;
