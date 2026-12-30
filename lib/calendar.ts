import { addDays, fromISODate, getMonday, toISODate } from "@/lib/mileage";
import { getActivityLabel, getRunType, hasWorkoutPlan } from "@/lib/workout";
import type { LockedWorkout, RunType, Workout } from "@/types";

export type DayKind = RunType | "cross" | "rest" | "hidden";

export interface DayMark {
  kind: DayKind;
  /** A past run that was planned but never logged. */
  missed: boolean;
  done: boolean;
  /** Read by screen readers, such as "Long run, 14 miles, completed". */
  label: string;
}

export const KIND_LABELS: Record<RunType | "cross", string> = { easy: "Easy", workout: "Workout", long: "Long run", cross: "Cross-training" };

export function getDayKind(workout: Workout): DayKind {
  if (workout.activity_type === "rest") return "rest";
  return workout.activity_type === "cross_training" ? "cross" : getRunType(workout);
}

/** What each day of the calendar shows, by date. */
export function getDayMarks(workouts: Workout[], locked: LockedWorkout[], today: string): Map<string, DayMark> {
  const marks = new Map<string, DayMark>();
  // Always the same mark, so it never hints at what is coming.
  locked.forEach((item) => marks.set(item.date, { kind: "hidden", missed: false, done: false, label: "not shared yet" }));
  workouts.forEach((workout) => {
    const kind = getDayKind(workout);
    const isRun = workout.activity_type === "run";
    const miles = workout.actual_miles ?? workout.planned_miles;
    const missed = isRun && hasWorkoutPlan(workout) && !workout.completed_at && workout.date < today;
    marks.set(workout.date, {
      kind,
      missed,
      done: workout.completed_at !== null,
      label: [
        isRun ? KIND_LABELS[kind as RunType] : getActivityLabel(workout.activity_type),
        isRun && miles !== null ? `${miles} miles` : null,
        workout.completed_at ? "completed" : missed ? "not logged" : null
      ].filter(Boolean).join(", ")
    });
  });
  return marks;
}

// Pages are counted from a fixed point, so a date always lands on the same one.
const FIRST_YEAR = 2020;
const FIRST_MONDAY = "2019-12-30";
export const MONTH_COUNT = 12 * 30;
export const WEEK_COUNT = 52 * 30;

export function getMonthIndex(date: string): number {
  const [year, month] = date.split("-").map(Number);
  return (year - FIRST_YEAR) * 12 + month - 1;
}

export function getMonthStart(index: number): string {
  return toISODate(new Date(FIRST_YEAR, index, 1));
}

export function getWeekIndex(date: string): number {
  // Rounded because a day is an hour longer or shorter when clocks change.
  return Math.round((fromISODate(getMonday(date)).getTime() - fromISODate(FIRST_MONDAY).getTime()) / (7 * 86_400_000));
}

export function getWeekStart(index: number): string {
  return addDays(FIRST_MONDAY, index * 7);
}

/** The Mondays of a month's weeks. Always the same number, so every month is the same height and swiping never makes the page jump. */
export function getMonthWeeks(monthStart: string, count = 6): string[] {
  const monday = getMonday(monthStart);
  return Array.from({ length: count }, (_, week) => addDays(monday, week * 7));
}

/** How many of those weeks have a day of the month in them: 4, 5 or 6. */
export function getMonthRowCount(date: string): number {
  const next = getMonthStart(getMonthIndex(date) + 1);
  return getGridRow(addDays(next, -1)) + 1;
}

/** Which row of its month a date is on. */
export function getGridRow(date: string): number {
  return getWeekIndex(date) - getWeekIndex(`${date.slice(0, 7)}-01`);
}

/** The day to select after swiping to a month: today if it's there, otherwise the first. */
export function getLandingDate(monthIndex: number, today: string): string {
  return getMonthIndex(today) === monthIndex ? today : getMonthStart(monthIndex);
}
