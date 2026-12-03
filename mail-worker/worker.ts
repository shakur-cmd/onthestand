import PostalMime, { addressParser } from "postal-mime";
import { convert } from "html-to-text";
import { emailAddress, forwardedHeader, MAX_FORWARD_TEXT, MAX_FROM_NAME, MAX_SUBJECT, officeDomain, sha256 } from "../shared/mail";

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
  const fullText = (text?.trim() || convert(html ?? "", { wordwrap: false, selectors: [{ selector: "a", options: { ignoreHref: true } }] })).trim();
  const body = fullText.slice(0, MAX_FORWARD_TEXT).replace(/[\uD800-\uDBFF]$/u, "");
  if (!body) throw new Error("No email text");

  const header = forwardedHeader(body.replaceAll("\r\n", "\n"));
  const parsed = header ? addressParser(header[1]) : [];
  const officeFrom = parsed.length === 1 ? emailAddress(parsed[0].address) : undefined;
  return {
    from, fromName: sentBy?.name?.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, MAX_FROM_NAME).replace(/[\uD800-\uDBFF]$/u, "") || undefined,
    subject: subject.slice(0, MAX_SUBJECT).replace(/[\uD800-\uDBFF]$/u, ""), text: body,
    officeFrom, officeVerified: officeDomain(officeFrom), originalSha256: await sha256(fullText),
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
        redirect: "manual",  // Workers reject "error"; a 3xx still fails the !ok check below
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new Error("Mail intake is unavailable");
    }
    if (response.status === 429) return message.setReject("Daily forwarding limit reached");
    if (!response.ok) throw new Error("Mail intake is unavailable");
  },
};
