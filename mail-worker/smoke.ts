// Runs the Worker in workerd (bun test mocks fetch, which hid a runtime-only failure).
// Usage: bun smoke.ts
const seen: { auth: string | null; body: any }[] = [];
const convex = Bun.serve({ port: 0, async fetch(req) {
  seen.push({ auth: req.headers.get("authorization"), body: await req.json() });
  return new Response(null, { status: 204 });
} });
const dev = Bun.spawn(["bunx", "wrangler", "dev", "--port", "8788", "--var", `CONVEX_SITE_URL:http://localhost:${convex.port}`, "--var", "MAIL_SECRET:smoke-key"],
  { cwd: import.meta.dir, stdout: "pipe", stderr: "pipe" });
try {
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    await Bun.sleep(500);
    ready = await fetch("http://localhost:8788/").then(() => true, () => false);
  }
  if (!ready) throw new Error("wrangler dev did not start");
  const raw = "Message-ID: <smoke@example.com>\r\n" + await Bun.file(new URL("fixtures/gmail.eml", import.meta.url)).text();
  const res = await fetch("http://localhost:8788/cdn-cgi/handler/email?from=reader@example.com&to=replies@onthestand.org", { method: "POST", body: raw });
  const text = await res.text();
  if (res.status !== 200) throw new Error(`email handler failed (${res.status}): ${text.split("\n")[0]}`);
  if (seen.length !== 1 || seen[0].auth !== "Bearer smoke-key" || seen[0].body.officeVerified !== true)
    throw new Error("Worker did not post the parsed forward to Convex");
  console.log("PASS workerd smoke: email handled and posted to Convex");
} finally {
  dev.kill(); convex.stop(true);
}
