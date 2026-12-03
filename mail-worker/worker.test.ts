import { expect, mock, spyOn, test } from "bun:test";
import worker, { parseForward } from "./worker";
import { anonymizeForward } from "../shared/mail";

for (const [fixture, officeFrom, officeVerified, sentence] of [
  ["gmail", "casework@warren.senate.gov", true, "My phone is 555-0101"],
  ["outlook", "district@mail.house.gov", true, "Thank you for contacting our office."],
  ["non-gov", "casework@senate.gov.example.net", false, "This is an outside organization"],
] as const) {
  test(`parses the ${fixture} forward without mistaking a nested sender for the office`, async () => {
    const payload = await parseForward(Bun.file(new URL(`fixtures/${fixture}.eml`, import.meta.url)).stream(), "Reader@Example.com");
    expect(payload).toMatchObject({ from: "header@example.net", officeFrom, officeVerified });
    expect(payload.subject).toEndWith("Your note about rural clinics");
    expect(payload.text).toContain(sentence);
  });
}

test("does not treat a From line outside a forwarded header as a sender", async () => {
  const payload = await parseForward("Subject: hi\r\n\r\nFrom: office@senate.gov\r\nordinary prose", "reader@example.com");
  expect(payload.officeFrom).toBeUndefined();
  expect(payload.officeVerified).toBe(false);
});

test("rejects wrong recipients and oversized mail without reading the body", async () => {
  const setReject = mock();
  let reads = 0;
  for (const [to, rawSize] of [["wrong@onthestand.org", 1], ["replies@onthestand.org", 2 ** 20 + 1]] as const) {
    await worker.email({ to, rawSize, from: "reader@example.com", get raw(): never { reads++; throw Error("read rejected message"); }, setReject }, {
      CONVEX_SITE_URL: "https://test.convex.site", MAIL_SECRET: "test-key",
    });
  }
  expect(reads).toBe(0);
  expect(setReject).toHaveBeenCalledTimes(2);
});

test("sends an authenticated JSON POST and lets temporary upstream failures retry", async () => {
  let request: Request | undefined;
  const fetch = spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    request = new Request(input, init);
    return new Response(null, { status: 503 });
  });
  const setReject = mock();
  const raw = Bun.file(new URL("fixtures/gmail.eml", import.meta.url));
  try {
    await expect(worker.email({
      to: "replies@onthestand.org", from: "reader@example.com", raw: raw.stream(), rawSize: raw.size, setReject,
    }, { CONVEX_SITE_URL: "https://test.convex.site", MAIL_SECRET: "test-key" })).rejects.toThrow("Mail intake is unavailable");
    expect(setReject).not.toHaveBeenCalled();
    expect(request?.url).toBe("https://test.convex.site/mail/forward");
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("authorization")).toBe("Bearer test-key");
    expect(await request?.json()).toMatchObject({ from: "header@example.net", fromName: "Constituent", officeVerified: true });
  } finally {
    fetch.mockRestore();
  }
});

test("reads Apple Mail forwards and takes the forwarder from the From header, not a bounce envelope", async () => {
  const payload = await parseForward(Bun.file(new URL("fixtures/apple.eml", import.meta.url)).stream(), "bounce+x1@mailer.example.com");
  expect(payload).toMatchObject({ from: "jane@icloud.com", fromName: "Jane Reader", officeFrom: "senator@markey.senate.gov", officeVerified: true });
});

test("falls back to the envelope sender when the From header has no usable address", async () => {
  const payload = await parseForward("From: undisclosed\r\nSubject: hi\r\n\r\nThanks", "Reader@Example.com");
  expect(payload.from).toBe("reader@example.com");
});

test("intake fingerprints the entire decoded body even when its review copy is capped", async () => {
  const body = "Full office reply. ".repeat(1200) + "End of long reply.";
  const payload = await parseForward("From: " + "A".repeat(220) + " <reader@example.com>\r\n\r\n" + body, "reader@example.com");
  expect(payload.fromName).toBe("A".repeat(200));
  expect(payload.text).toBe(body.slice(0, 20_000));
  expect(payload.originalSha256).toBe(new Bun.CryptoHasher("sha256").update(body).digest("hex"));
});

for (const [fixture, header, officeReply, privateParts] of [
  ["gmail", "From: Office Correspondence <casework@warren.senate.gov>", "Our office supports keeping them open.", ["Here is the answer I got.", "Constituent", "Please help my local clinic.", "555-0101"]],
  ["outlook", "From: District Office <district@mail.house.gov>", "Thank you for contacting our office.", ["For review", "Constituent"]],
  ["apple", "From: Senator Office <senator@markey.senate.gov>", "Thank you for writing about rural clinics.", ["See below.", "Jane", "Reader"]],
] as const) {
  test(`anonymizes the ${fixture} fixture while preserving its office reply and headers`, async () => {
    const parsed = await parseForward(Bun.file(new URL(`fixtures/${fixture}.eml`, import.meta.url)).stream(), "reader@example.com");
    const result = anonymizeForward(parsed);
    expect(result).toStartWith(header);
    expect(result).toMatch(/^(?:Date|Sent): /m);
    expect(result).toContain("Subject: Your note about rural clinics");
    expect(result).toContain(officeReply);
    expect(result).not.toMatch(/^(?:To|Cc|Bcc):/im);
    for (const part of [parsed.from, ...privateParts]) expect(result).not.toContain(part);
  });
}

const privateSender = { from: "jane@example.org", fromName: "Jane Q. O’Neil", officeFrom: "jane@house.gov" };
const header = [
  "From: District Office <jane@house.gov>",
  "To: someone",
  "  folded recipient",
  "Date: Tuesday",
  "Cc: another person",
  "Bcc: someone else",
  "Subject: Reply to Jane",
].join("\r\n");

test("redacts direct identifiers and quotes while keeping the office's words", () => {
  const text = [
    "Forwarder's covering note.", header, "",
    "Dear JANE O’Neil, our office read your letter.",
    "Janeville has clinics. Call (202) 555-0101 ext. 9 or email Jane@Example.org.",
    "We wrote to 123 N. Main Street, Springfield, IL 62704-1234.",
    "> A standalone quote.",
    "This office sentence continues.",
    "On Mon, Nov 30, 2026, Jane wrote:",
    "This is the unprefixed original message.",
  ].join("\r\n");
  expect(anonymizeForward({ ...privateSender, text })).toBe([
    "From: District Office <jane@house.gov>",
    "Date: Tuesday",
    "Subject: Reply to [name]",
    "",
    "Dear [name] O’[name], our office read your letter.",
    "Janeville has clinics. Call [phone] or email [email].",
    "We wrote to [address], Springfield, [address].",
    "This office sentence continues.",
  ].join("\n"));
});

test.each([
  ["-----Original Message-----", "quoted subject and body"],
  ["From: Jane <jane@example.org>\nSent: Monday\nSubject: Private", "quoted subject and body"],
])("cuts the constituent's original from the %s marker onward", (marker, quote) => {
  const result = anonymizeForward({ ...privateSender, text: header + "\n\nOffice wrote this.\n\n" + marker + "\n" + quote });
  expect(result).toEndWith("Office wrote this.");
  expect(result).not.toContain(marker);
  expect(result).not.toContain(quote);
});

test("with no forward header, keeps prose and redacts its contact details", () => {
  expect(anonymizeForward({
    ...privateSender, text: "Dear jane, call 555-0101 or write to jane@example.org or 7 Elm Rd. Our office is here to help.",
  })).toBe("Dear [name], call [phone] or write to [email] or [address]. Our office is here to help.");
});
