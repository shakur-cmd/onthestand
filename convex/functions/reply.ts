export function validPair(e: unknown, m: unknown): boolean {
  return typeof e === "string" && e.length <= 120 &&
    /^(?:[sh][1-9]\d{0,2}-[1-9]\d{0,4}|[ix]:[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(e) &&
    typeof m === "string" && /^[A-Z]\d{6}$/.test(m);
}

export function replyText(text: unknown): string | undefined {
  if (typeof text === "string" && text.length <= 2000) return text.trim() || undefined;
}

export function utcDay(time = Date.now()): string {
  return new Date(time).toISOString().slice(0, 10).replaceAll("-", "");
}
