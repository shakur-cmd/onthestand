export const MAX_SUBJECT = 500;
export const MAX_FORWARD_TEXT = 20_000;

export function emailAddress(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 254) return;
  const address = value.trim().toLowerCase();
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(address)) return;
  return address;
}

export function officeDomain(email?: string): boolean {
  return /[@.](?:senate|house)\.gov$/.test(email ?? "");
}
