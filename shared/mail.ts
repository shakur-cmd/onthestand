export const MAX_SUBJECT = 500;
export const MAX_FORWARD_TEXT = 20_000;
export const MAX_FROM_NAME = 200;

export function emailAddress(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 254) return;
  const address = value.trim().toLowerCase();
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(address)) return;
  return address;
}

export function officeDomain(email?: string): boolean {
  return /[@.](?:senate|house)\.gov$/.test(email ?? "");
}

export async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, "0")).join("");
}

// Both intake and moderation must use the same first inline header, not a quoted sender.
export function forwardedHeader(text: string) {
  return /^[ \t]*From:[ \t]*(\S[^\n]*)\n(?:[ \t]*(?:To|Cc|Bcc):[^\n]*\n(?:[ \t]+(?![ \t]|\w+:)\S[^\n]*\n)*)*[ \t]*(?:Date|Sent|Subject):/im.exec(text);
}

type Sender = { from: string; fromName?: string; officeFrom?: string };

export function redactPersonalDetails(text: string, { from, fromName, officeFrom }: Sender): string {
  const names = new Set(fromName?.toLowerCase().match(/\p{L}[\p{L}\p{M}]*\p{L}\p{M}*/gu));
  const office = officeFrom?.toLowerCase();
  return text.split(/([a-z0-9.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+)/i).map((part, i) => {
    if (i % 2) return part.toLowerCase() === office && office !== from.toLowerCase() ? part : "[email]";
    return part
      .replace(/\b(?:[A-Z]{2}[ \t]+\d{5}(?:-\d{4})?|\d{5}(?:-\d{4})?[ ,\t]+[A-Z]{2})\b/g, "[address]")
      .replace(/\b\d+[a-z]?(?:[ \t]+[\p{L}\d.'’-]+){1,6}?[ \t]+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|circle|cir|place|pl|terrace|ter|way|parkway|pkwy|highway|hwy|trail|trl)\b/giu, "[address]")
      .replace(/(?<!\w)(?:(?:\+?1[ .-]?)?(?:\(\d{3}\)[ .-]?|\d{3}[ .-]?)\d{3}[ .-]?\d{4}|\d{3}[ .-]\d{4})(?:[ \t]*(?:ext\.?|x|#)[ \t]*\d+)?\b/gi, "[phone]")
      .replace(/\[(?:address|phone)\]|[\p{L}\p{M}\p{N}_]+/gu, word => names.has(word.toLowerCase()) ? "[name]" : word);
  }).join("");
}

export function anonymizeForward({ text, ...sender }: Sender & { text: string }): string {
  const normalized = text.replaceAll("\r\n", "\n");
  const first = forwardedHeader(normalized);
  if (!first) return redactPersonalDetails(text, sender);

  let inHeader = true;
  let dropField = false;
  const lines: string[] = [];
  const reply = normalized.slice(first.index);
  const afterFrom = reply.indexOf("\n") + 1;
  const nested = forwardedHeader(reply.slice(afterFrom));
  const end = nested ? afterFrom + nested.index : reply.length;
  for (const line of reply.slice(0, end).split("\n")) {
    if (/^[ \t]*(?:On[ \t].*wrote:[ \t]*$|-+[ \t]*Original Message[ \t]*-+[ \t]*$)/i.test(line)) break;
    if (/^[ \t]*>/.test(line)) continue;
    if (inHeader) {
      const field = /^[ \t]*(From|Date|Sent|Subject|To|Cc|Bcc):/i.exec(line);
      if (field) dropField = /^(?:To|Cc|Bcc)$/i.test(field[1]);
      else if (!/^[ \t]+\S/.test(line)) inHeader = false;
      if (inHeader && dropField) continue;
    }
    lines.push(line);
  }
  return redactPersonalDetails(lines.join("\n").trim(), sender);
}
