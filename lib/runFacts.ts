import { formatMiles } from "@/lib/mileage";
import type { RunDetails, RunPlace, Workout } from "@/types";

export const NO_DETAILS: RunDetails = { duration_seconds: null, heart_rate: null, place: null };

export const PLACE_LABELS: Record<RunPlace, string> = { outside: "Outside", treadmill: "Treadmill", track: "Track" };

/** Seconds from "42", "42:10" or "1:05:30", or null if it isn't a time. A single number is minutes. */
export function parseDuration(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || !parts.every((part) => /^\d{1,3}$/.test(part))) return null;
  const numbers = parts.map(Number);
  // Only the first part can go past 59, as in "75:00".
  if (numbers.slice(1).some((number) => number > 59)) return null;
  const [hours, minutes, seconds] = numbers.length === 3 ? numbers : [0, numbers[0], numbers[1] ?? 0];
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 && total <= 48 * 3600 ? total : null;
}

/** "42:10" or "1:05:30". */
export function formatDuration(total: number): string {
  const seconds = Math.round(total);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

export interface RunFact {
  label: string;
  value: string;
}

/**
 * What was measured about a finished run, whoever measured it: the athlete now, a watch later.
 * Leaves out anything unknown.
 */
export function getRunFacts(workout: Workout): RunFact[] {
  const { actual_miles: miles, planned_miles: planned, duration_seconds: duration, heart_rate: heartRate } = workout;
  const facts: RunFact[] = [];
  if (miles !== null) {
    // Only worth pointing out when the run differed from the plan.
    const differs = planned !== null && Math.abs(planned - miles) >= 0.5;
    facts.push({ label: differs ? `of ${formatMiles(planned)} mi` : "miles", value: formatMiles(miles) });
  }
  if (duration !== null) facts.push({ label: "time", value: formatDuration(duration) });
  if (duration !== null && miles) facts.push({ label: "per mile", value: formatDuration(duration / miles) });
  if (heartRate !== null) facts.push({ label: "avg heart rate", value: String(heartRate) });
  return facts;
}
