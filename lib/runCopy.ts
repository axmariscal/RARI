import { getWorkoutTitle } from "@/lib/workout";
import type { Workout } from "@/types";

const SENTENCES: Record<string, string> = {
  "Easy run": "Slow enough to chat.",
  "Recovery run": "Slower than you think.",
  "Medium-long run": "Comfortable and steady.",
  "Long run": "Steady all the way.",
  Workout: "Strong, not flat out.",
  "Double-threshold workout": "Two controlled efforts."
};

const LABELS = Object.keys(SENTENCES);

/** What the coach wrote, without the run's name or the note templates leave for the coach. */
export function getCoachNotes(notes: string): string {
  const lines = notes.split("\n").map((line) => {
    const [label, ...rest] = line.split(" · ");
    const text = (LABELS.includes(label.trim()) ? rest.join(" · ") : line).trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  });
  return lines.filter((line) => line && !LABELS.includes(line) && !/coach to add/i.test(line)).join("\n");
}

/**
 * The one line under a run's name: the coach's own words if there are any, otherwise a
 * plain description of the effort. Null when nobody has said what kind of run it is.
 */
export function getRunLine(workout: Workout): string | null {
  return getCoachNotes(workout.notes).split("\n")[0] || SENTENCES[getWorkoutTitle(workout)] || null;
}
