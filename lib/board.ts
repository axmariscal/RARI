import { addDays, formatMiles, getMonday } from "@/lib/mileage";
import { getCompletedMiles } from "@/lib/workout";
import type { Workout } from "@/types";

export type BoardState = "done" | "hard" | "missed" | "planned" | "off";

export interface BoardDay {
  date: string;
  state: BoardState;
  /** Miles run, or planned if the run hasn't happened. "XT" for cross-training, empty when off. */
  text: string;
}

/** One athlete's week for the team board, Monday to Sunday. */
export function getBoardWeek(workouts: Workout[], today: string, excused: boolean): BoardDay[] {
  const monday = getMonday(today);
  const byDate = new Map(workouts.map((workout) => [workout.date, workout]));
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    const workout = byDate.get(date);
    if (!workout || workout.activity_type === "rest") return { date, state: "off", text: "" };
    if (workout.activity_type === "cross_training") return { date, state: "planned", text: "XT" };
    if (workout.completed_at) {
      return { date, state: workout.effort === 5 ? "hard" : "done", text: formatMiles(Math.round(getCompletedMiles(workout))) };
    }
    return { date, state: date < today && !excused ? "missed" : "planned", text: formatMiles(Math.round(workout.planned_miles ?? 0)) };
  });
}

/** Who has finished today's run, of those who had one. */
export function getTodayProgress(teams: { name: string; workouts: Workout[] }[], today: string): { done: number; total: number; waiting: string[] } {
  const runs = teams.flatMap(({ name, workouts }) => {
    const run = workouts.find((workout) => workout.date === today && workout.activity_type === "run");
    return run ? [{ name, done: run.completed_at !== null }] : [];
  });
  return { done: runs.filter((run) => run.done).length, total: runs.length, waiting: runs.filter((run) => !run.done).map((run) => run.name) };
}

/** "Leo", "Leo and Maya" or "Leo, Maya and 3 more", first names only. */
export function listNames(names: string[]): string {
  const first = names.map((name) => name.split(/\s+/)[0]);
  if (first.length <= 2) return first.join(" and ");
  return `${first[0]}, ${first[1]} and ${first.length - 2} more`;
}
