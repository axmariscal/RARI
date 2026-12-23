import { addDays, fromISODate, getWeekDates, formatMiles } from "@/lib/mileage";
import { getCompletedMiles, getWorkoutTitle, hasWorkoutPlan } from "@/lib/workout";
import type { Workout } from "@/types";

export interface RosterStatus {
  label: string;
  needsAttention: boolean;
  /** Higher sorts first. */
  priority: number;
}

function describeToday(workout?: Workout): string {
  if (!workout) return "Nothing today";
  if (workout.completed_at) return `✓ Ran ${formatMiles(getCompletedMiles(workout))} mi today`;
  return `Today: ${getWorkoutTitle(workout)}${workout.planned_miles !== null ? `, ${formatMiles(workout.planned_miles)} mi` : ""}`;
}

/**
 * What a coach should know about an athlete at a glance.
 * Athletes without an account can't log runs, so theirs never count as unlogged.
 */
export function getRosterStatus(workouts: Workout[], today: string, connected: boolean): RosterStatus {
  const weekAgo = addDays(today, -7);
  const unlogged = connected
    ? workouts.filter((workout) =>
        workout.activity_type === "run" &&
        workout.planned_miles !== null &&
        !workout.completed_at &&
        workout.date >= weekAgo &&
        workout.date < today
      ).length
    : 0;
  if (unlogged > 0) {
    return { label: `${unlogged} ${unlogged === 1 ? "run" : "runs"} not logged`, needsAttention: true, priority: 100 + unlogged };
  }

  const week = getWeekDates(today);
  const hasPlanBetween = (start: string, end: string) =>
    workouts.some((workout) => workout.date >= start && workout.date <= end && hasWorkoutPlan(workout));
  if (!hasPlanBetween(week[0], week[6])) {
    return { label: "No plan this week", needsAttention: true, priority: 50 };
  }
  // Only worth raising once the week is far enough along to plan the next one.
  const isThursdayOrLater = (fromISODate(today).getDay() + 6) % 7 >= 3;
  if (isThursdayOrLater && !hasPlanBetween(addDays(week[0], 7), addDays(week[6], 7))) {
    return { label: "Next week isn’t planned", needsAttention: true, priority: 40 };
  }

  return {
    label: connected ? describeToday(workouts.find((workout) => workout.date === today)) : "Not connected yet",
    needsAttention: false,
    priority: 0
  };
}
