import { useAppData } from "@/lib/AppContext";
import { getWeekDates, sumMileage, toISODate } from "@/lib/mileage";
import { getRosterStatus } from "@/lib/roster";
import { getCompletedMiles } from "@/lib/workout";
import type { Workout } from "@/types";

/** Every athlete with this week's progress, those needing attention first. */
export function useRoster() {
  const { athletes, workouts, demoMode } = useAppData();
  const today = toISODate(new Date());
  const weekDates = getWeekDates(today);

  const workoutsByAthlete = new Map<string, Workout[]>();
  workouts.forEach((workout) => {
    const existing = workoutsByAthlete.get(workout.athlete_id);
    if (existing) existing.push(workout);
    else workoutsByAthlete.set(workout.athlete_id, [workout]);
  });

  return athletes
    .map((athlete) => {
      const athleteWorkouts = workoutsByAthlete.get(athlete.id) ?? [];
      const week = athleteWorkouts.filter((workout) => workout.date >= weekDates[0] && workout.date <= weekDates[6]);
      const connected = demoMode || Boolean(athlete.auth_user_id);
      return {
        athlete,
        connected,
        status: getRosterStatus(athleteWorkouts, today, connected),
        plannedMiles: sumMileage(week),
        completedMiles: week.reduce((total, workout) => total + getCompletedMiles(workout), 0)
      };
    })
    .sort((a, b) => b.status.priority - a.status.priority || a.athlete.name.localeCompare(b.athlete.name));
}

export type RosterEntry = ReturnType<typeof useRoster>[number];
