import { expect, mock, spyOn, test } from "bun:test";
import worker, { parseForward } from "./worker";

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
    expect(await request?.json()).toMatchObject({ from: "header@example.net", officeVerified: true });
  } finally {
    fetch.mockRestore();
  }
});

test("reads Apple Mail forwards and takes the forwarder from the From header, not a bounce envelope", async () => {
  const payload = await parseForward(Bun.file(new URL("fixtures/apple.eml", import.meta.url)).stream(), "bounce+x1@mailer.example.com");
  expect(payload).toMatchObject({ from: "jane@icloud.com", officeFrom: "senator@markey.senate.gov", officeVerified: true });
});

test("falls back to the envelope sender when the From header has no usable address", async () => {
  const payload = await parseForward("From: undisclosed\r\nSubject: hi\r\n\r\nThanks", "Reader@Example.com");
  expect(payload.from).toBe("reader@example.com");
});
