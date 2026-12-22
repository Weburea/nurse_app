/**
 * Neon addresses end in sslmode=require. The pg driver is changing what that
 * means, so ask for the strict check (verify-full) by name to keep today's security.
 */
export function strictSslUrl(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("sslmode", "verify-full");
  return parsed.toString();
}
