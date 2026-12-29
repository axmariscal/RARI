import { addDays, formatMiles, getMonday } from "@/lib/mileage";
import { getCompletedMiles, hasWorkoutPlan } from "@/lib/workout";
import type { Workout } from "@/types";

const ON_PLAN = 0.8;

function groupByWeek(workouts: Workout[]): Map<string, Workout[]> {
  const weeks = new Map<string, Workout[]>();
  workouts.forEach((workout) => {
    const monday = getMonday(workout.date);
    weeks.set(monday, [...(weeks.get(monday) ?? []), workout]);
  });
  return weeks;
}

/** A plan day is a run or a rest day. Cross-training can't be logged, so it never counts for or against. */
function followedPlan(week: Workout[], today: string): boolean | null {
  const planned = week.filter((workout) => hasWorkoutPlan(workout) && workout.activity_type !== "cross_training");
  if (!planned.length) return null;
  const runs = planned.filter((workout) => workout.activity_type === "run");
  const runsDone = runs.filter((workout) => workout.completed_at).length;
  const restDone = planned.filter((workout) => workout.activity_type === "rest" && workout.date <= today).length;
  // Rest days alone can't carry a week that had runs in it.
  if (runs.length && !runsDone) return false;
  return (runsDone + restDone) / planned.length >= ON_PLAN;
}

/**
 * Weeks in a row with at least 80% of the plan followed. Excused weeks and weeks without a plan
 * are skipped: they neither add to the count nor end it.
 */
export function getWeeksOnPlan(workouts: Workout[], excusedWeeks: string[], today: string, weekHasLockedDays = false): number {
  const weeks = groupByWeek(workouts);
  const thisWeek = getMonday(today);
  const earliest = [...weeks.keys()].sort()[0];
  if (!earliest) return 0;

  let count = 0;
  // This week only ever adds to the count, and only once its whole plan is known.
  if (!weekHasLockedDays && !excusedWeeks.includes(thisWeek) && followedPlan(weeks.get(thisWeek) ?? [], today)) count += 1;
  for (let week = addDays(thisWeek, -7); week >= earliest; week = addDays(week, -7)) {
    if (excusedWeeks.includes(week)) continue;
    const followed = followedPlan(weeks.get(week) ?? [], today);
    if (followed === null) continue;
    if (!followed) break;
    count += 1;
  }
  return count;
}

/** One true, encouraging thing to say about a finished run, or null when nothing stands out. */
export function getRunHighlight(workout: Workout, workouts: Workout[], lockedDates: string[]): string | null {
  const miles = getCompletedMiles(workout);
  const earlier = workouts.filter((item) => item.completed_at && item.date < workout.date);
  const sixWeeksAgo = addDays(workout.date, -42);
  const recent = earlier.filter((item) => item.date >= sixWeeksAgo);
  // Needs enough history for "longest" to mean something.
  if (miles > 0 && recent.length >= 4 && recent.every((item) => getCompletedMiles(item) < miles)) {
    return earlier.every((item) => getCompletedMiles(item) < miles) ? "Your longest run yet" : "Your longest run in 6 weeks";
  }

  const monday = getMonday(workout.date);
  const runs = workouts.filter((item) => item.activity_type === "run" && item.planned_miles !== null && item.date >= monday && item.date <= addDays(monday, 6));
  const done = runs.filter((item) => item.completed_at).length;
  const moreToCome = lockedDates.some((date) => date >= monday && date <= addDays(monday, 6));
  if (!moreToCome && runs.length > 1 && done === runs.length) return "Every run this week, done";
  const due = runs.filter((item) => item.date <= workout.date);
  if (due.length > 1 && due.every((item) => item.completed_at)) return `${due.length} for ${due.length} this week`;
  return null;
}

export function describeRestDay(milesThisWeek: number): string {
  return milesThisWeek > 0
    ? `You’ve earned it: ${formatMiles(milesThisWeek)} miles so far this week. Rest is part of the plan.`
    : "Rest is part of the plan. It’s when the training sinks in.";
}

export interface WeekMiles {
  /** The Monday it starts on. */
  weekStart: string;
  miles: number;
}

/** Miles run in each of the last weeks, oldest first. The last one is this week so far. */
export function getWeeklyMiles(workouts: Workout[], today: string, count: number): WeekMiles[] {
  const totals = new Map<string, number>();
  workouts.forEach((workout) => {
    const miles = getCompletedMiles(workout);
    if (miles > 0) totals.set(getMonday(workout.date), (totals.get(getMonday(workout.date)) ?? 0) + miles);
  });
  const thisWeek = getMonday(today);
  return Array.from({ length: count }, (_, index) => {
    const weekStart = addDays(thisWeek, (index - count + 1) * 7);
    return { weekStart, miles: totals.get(weekStart) ?? 0 };
  });
}

export interface Milestones {
  longestRun: number;
  biggestWeek: number;
  runs: number;
  miles: number;
}

export function getMilestones(workouts: Workout[]): Milestones {
  const runs = workouts.filter((workout) => workout.completed_at);
  const weeks = [...groupByWeek(runs).values()].map((week) => week.reduce((total, workout) => total + getCompletedMiles(workout), 0));
  return {
    longestRun: Math.max(0, ...runs.map(getCompletedMiles)),
    biggestWeek: Math.max(0, ...weeks),
    runs: runs.length,
    miles: runs.reduce((total, workout) => total + getCompletedMiles(workout), 0)
  };
}

const LONGEST_BUILD = 16;

/** Weeks of training behind and ahead of a race, or null once it has passed. */
export function getRaceBuild(workouts: Workout[], raceDate: string, today: string): { weeksDone: number; weeksLeft: number } | null {
  if (raceDate < today) return null;
  const weeksBetween = (from: string, to: string) => Math.round((Date.parse(getMonday(to)) - Date.parse(getMonday(from))) / (7 * 86_400_000));
  const firstRun = workouts.filter((workout) => workout.completed_at).map((workout) => workout.date).sort()[0];
  const weeksLeft = weeksBetween(today, raceDate);
  // Training from long before the race isn't part of building up to it.
  const weeksDone = firstRun && firstRun < today ? Math.min(weeksBetween(firstRun, today), Math.max(0, LONGEST_BUILD - weeksLeft)) : 0;
  return { weeksDone, weeksLeft };
}

/** Planned miles from tomorrow to the end of the week. Missed runs are left out, so nobody is nudged to make them up. */
export function getMilesAhead(workouts: Workout[], today: string): number {
  const sunday = addDays(getMonday(today), 6);
  return workouts
    .filter((workout) => workout.date > today && workout.date <= sunday && !workout.completed_at)
    .reduce((total, workout) => total + (workout.planned_miles ?? 0), 0);
}

export function getGreeting(name: string | undefined, hour: number, finished: boolean): string {
  const greeting = finished ? "Nice one" : hour >= 4 && hour < 12 ? "Morning" : hour >= 12 && hour < 17 ? "Afternoon" : "Evening";
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${greeting}, ${first}` : greeting;
}
