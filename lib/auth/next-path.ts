/**
 * Where to go after signing in. Only paths inside this app are allowed, so a
 * crafted link cannot send the user to another website.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/today";
  if (next.startsWith("/sign-in")) return "/today";
  return next;
}
