import PostalMime, { addressParser } from "postal-mime";
import { convert } from "html-to-text";
import { emailAddress, MAX_FORWARD_TEXT, MAX_SUBJECT, officeDomain } from "../shared/mail";

const recipient = "replies@onthestand.org";
const maxBytes = 2 ** 20;

type Mail = {
  from: string;
  to: string;
  rawSize: number;
  raw: ReadableStream<Uint8Array>;
  setReject(reason: string): void;
};
type Env = { CONVEX_SITE_URL: string; MAIL_SECRET: string };

export async function parseForward(raw: Mail["raw"] | string, sender: string) {
  const { from: sentBy, text, html, subject = "" } = await PostalMime.parse(raw, { maxNestingDepth: 30, maxHeadersSize: 64 * 1024 });
  // The envelope is often a bounce or forwarding address; the From header is the person (and what DMARC checks).
  const from = emailAddress(sentBy?.address) ?? emailAddress(sender);
  if (!from) throw new Error("Invalid sender");
  const body = (text?.trim() || convert(html ?? "", { wordwrap: false, selectors: [{ selector: "a", options: { ignoreHref: true } }] }))
    .trim().slice(0, MAX_FORWARD_TEXT).replace(/[\uD800-\uDBFF]$/u, "");
  if (!body) throw new Error("No email text");

  // Use the first forward block, not a later sender quoted inside it. Apple Mail puts Subject before Date.
  const header = /^(?:[ \t]*-+[ \t]*Forwarded message[ \t]*-+[ \t]*\n[ \t]*\n?)?[ \t]*From:[ \t]*([^\n]+)\n[ \t]*(?:Date|Sent|Subject):/im
    .exec(body.replaceAll("\r\n", "\n"));
  const parsed = header ? addressParser(header[1]) : [];
  const officeFrom = parsed.length === 1 ? emailAddress(parsed[0].address) : undefined;
  return {
    from, subject: subject.slice(0, MAX_SUBJECT).replace(/[\uD800-\uDBFF]$/u, ""), text: body,
    officeFrom, officeVerified: officeDomain(officeFrom),
  };
}

export default {
  async email(message: Mail, env: Env) {
    if (message.to.toLowerCase() !== recipient) return message.setReject("Wrong recipient");
    if (message.rawSize > maxBytes) return message.setReject("Message too large");

    let payload;
    try {
      payload = await parseForward(message.raw, message.from);
    } catch {
      return message.setReject("Could not read this email");
    }

    let response;
    try {
      response = await fetch(new URL("/mail/forward", env.CONVEX_SITE_URL), {
        method: "POST",
        headers: { Authorization: "Bearer " + env.MAIL_SECRET, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new Error("Mail intake is unavailable");
    }
    if (response.status === 429) return message.setReject("Daily forwarding limit reached");
    if (!response.ok) throw new Error("Mail intake is unavailable");
  },
};
