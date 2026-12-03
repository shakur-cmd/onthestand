import { expect, spyOn, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "./functions/schema";

const modules = Object.fromEntries([...new Bun.Glob("**/*.{ts,js}").scanSync("functions")]
  .filter(p => !p.endsWith(".d.ts")).map(p => ["./" + p, () => import("./functions/" + p)]));
const feed = await Bun.file(new URL("../tests/fixtures/substack-feed.xml", import.meta.url)).text();
const origin = "https://onthestand.org";
const posts = [
  { title: "Questions & answers", url: "https://onthestand.substack.com/p/questions?one=1&two=2", date: "2026-12-03T18:00:00.000Z", subtitle: "What did Congress do & who answered?" },
  { title: "What senators said (and didn’t)", url: "https://onthestand.substack.com/p/what-senators-said", date: "2026-12-02T15:00:00.000Z", subtitle: "One vote Two & three." },
];

test("parses Substack RSS into newest-first plain text and drops off-site and malformed items", async () => {
  const { parseSubstackFeed } = await import("./functions/http");
  expect(parseSubstackFeed(feed)).toEqual(posts);
});

test("limits the list and lengths without turning overlong URLs into broken links", async () => {
  const { parseSubstackFeed } = await import("./functions/http");
  const item = (day: number, url: string) => `<item><title>${"T".repeat(500)}</title><description>${"s".repeat(600)}</description><pubDate>2026-11-${day}</pubDate><link>${url}</link></item>`;
  const root = "https://onthestand.substack.com/p/";
  const rss = `<rss><channel>${Array.from({ length: 12 }, (_, i) => item(i + 10, root + (i + 10))).join("")}
    ${item(22, root + "x".repeat(3000))}${item(23, "http://onthestand.substack.com/p/insecure")}
    ${item(24, "blob:" + root + "blob")}${item(25, "https://name:password@onthestand.substack.com/p/private")}
    </channel></rss>`;
  const result = parseSubstackFeed(rss);
  expect(result.map(p => p.url)).toEqual(Array.from({ length: 10 }, (_, i) => root + (21 - i)));
  expect(result[0].title.length).toBeLessThanOrEqual(160);
  expect(result[0].subtitle.length).toBeLessThanOrEqual(300);
});

test("GET /posts returns the feed with the shared origin policy and ten-minute cache", async () => {
  const upstream = spyOn(globalThis, "fetch").mockImplementation(async () => new Response(feed));
  try {
    const t = convexTest(schema, modules);
    const response = await t.fetch("/posts", { headers: { Origin: origin } });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(response.headers.get("vary")).toBe("Origin");
    expect(response.headers.get("cache-control")).toBe("public, max-age=600");
    expect(await response.json()).toEqual({ posts });
    // A fresh 10-minute bucket each call window, so a stale CDN copy of /feed is not served for long.
    expect(upstream.mock.calls[0][0]).toBe("https://onthestand.substack.com/feed?t=" + Math.floor(Date.now() / 600000));
  } finally { upstream.mockRestore(); }
});

test("GET /posts refuses an untrusted origin without contacting the feed", async () => {
  const upstream = spyOn(globalThis, "fetch").mockImplementation(async () => new Response(feed));
  try {
    const response = await convexTest(schema, modules).fetch("/posts", {
      headers: { Origin: "https://onthestand.org.other.example" },
    });
    expect(response.status).toBe(403);
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
    expect(upstream).not.toHaveBeenCalled();
  } finally { upstream.mockRestore(); }
});

test("GET /posts returns an empty 502 for HTTP, invalid feed or network failure", async () => {
  const upstream = spyOn(globalThis, "fetch")
    .mockImplementationOnce(async () => new Response("private upstream error", { status: 503 }))
    .mockImplementationOnce(async () => new Response("<html>not a feed</html>"))
    .mockImplementationOnce(async () => { throw new Error("private network error"); });
  try {
    const t = convexTest(schema, modules);
    for (let i = 0; i < 3; i++) {
      const response = await t.fetch("/posts", { headers: { Origin: origin } });
      expect(response.status).toBe(502);
      expect(await response.text()).toBe("");
      expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    }
  } finally { upstream.mockRestore(); }
});
