import type { CardEntry } from "@/lib/coachCards";
import { addDays, fromISODate, getMonday, toISODate } from "@/lib/mileage";
import { hasPlanBetween } from "@/lib/roster";
import type { CoachSettings } from "@/types";

export interface Todo<Entry> {
  /** Athletes with nothing at all planned this week. */
  thisWeek: Entry[];
  /** The next stretch the coach plans, and who still needs it. */
  ahead: { unit: "week" | "month"; start: string; missing: Entry[] };
  /** Athletes who can't see their plan because they haven't joined. */
  notConnected: Entry[];
}

export function getTodo<Entry extends CardEntry>(entries: Entry[], today: string, rhythm: CoachSettings["planning_rhythm"]): Todo<Entry> {
  const monday = getMonday(today);
  const monthly = rhythm === "monthly";
  const date = fromISODate(today);
  const start = monthly ? toISODate(new Date(date.getFullYear(), date.getMonth() + 1, 1)) : addDays(monday, 7);
  const end = monthly ? toISODate(new Date(date.getFullYear(), date.getMonth() + 2, 0)) : addDays(monday, 13);
  const without = (from: string, to: string) => entries.filter((entry) => !hasPlanBetween(entry.workouts, from, to));
  return {
    thisWeek: without(monday, addDays(monday, 6)),
    ahead: { unit: monthly ? "month" : "week", start, missing: without(start, end) },
    notConnected: entries.filter((entry) => !entry.connected)
  };
}
