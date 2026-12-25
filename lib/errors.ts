const OFFLINE = "Couldn’t reach the server. Check your connection and try again.";

/**
 * A message worth showing to people. Supabase returns database errors as plain
 * objects rather than Error instances, so `instanceof Error` alone misses them.
 */
export function getErrorMessage(caught: unknown, fallback: string): string {
  if (typeof caught !== "object" || caught === null) return fallback;
  const code = "code" in caught ? caught.code : undefined;
  const message = "message" in caught && typeof caught.message === "string" ? caught.message : "";

  if (/network request failed|failed to fetch|load failed|fetch failed|networkerror/i.test(message)) return OFFLINE;
  // P0001 is a message written in our own database functions, such as an expired invite.
  if (code === "P0001" && message) return message;
  // A database rule rejected the change, usually because the data moved on since it was loaded.
  if (code === "23514" || code === "23505") return "This changed since you opened it. Refresh and try again.";
  if (code === "42501") return "You don’t have permission to do that.";
  return caught instanceof Error && message ? message : fallback;
}
