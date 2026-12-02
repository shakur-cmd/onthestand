// Save a statement source page as plain text so quotes can be checked later.
// Usage: bun scripts/save-source.ts <url> [<url> ...]
// Writes .cache/statements-src/<sha1(url)>.txt (and .html) and appends "<sha1>\t<url>" to index.tsv.
// The URL saved must be exactly the source.url used in data/statements.json.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

const dir = ".cache/statements-src";
mkdirSync(dir, { recursive: true });

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(parseInt(e[1].toLowerCase() === "x" ? e.slice(2) : e.slice(1), e[1].toLowerCase() === "x" ? 16 : 10))
      : entities[e.toLowerCase()] ?? m);
}

// Keep JSON-LD/JSON script bodies: some sites only carry article text there.
export function toText(html: string) {
  let s = html.replace(/<(style|svg|noscript)[^>]*>[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (_m, attrs: string, body: string) =>
    /application\/(ld\+)?json/i.test(attrs) ? ` ${body} ` : " ");
  s = s.replace(/<br\s*\/?>|<\/(p|li|h\d|div|blockquote)>/gi, "\n").replace(/<[^>]+>/g, " ");
  s = decode(s).replace(/\\u2019/g, "’").replace(/\\u201c/g, "“").replace(/\\u201d/g, "”");
  return s.replace(/[ \t\r\f\v ]+/g, " ").replace(/\n\s*\n+/g, "\n");
}

for (const url of process.argv.slice(2)) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  const html = await res.text();
  const sha = createHash("sha1").update(url).digest("hex");
  const text = toText(html);
  writeFileSync(`${dir}/${sha}.html`, html);
  writeFileSync(`${dir}/${sha}.txt`, text);
  appendFileSync(`${dir}/index.tsv`, `${sha}\t${url}\n`);
  // A 200 can still be a bot wall or paywall stub: read the .txt before using it.
  console.log(`${res.status} ${text.length} chars ${dir}/${sha}.txt ${url}`);
}
