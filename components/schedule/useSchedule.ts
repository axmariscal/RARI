import { useMemo, useState } from "react";
import { addDays, formatMiles, fromISODate, getWeekDates, sumMileage, toISODate } from "@/lib/mileage";
import { getCompletedMiles } from "@/lib/workout";
import type { LockedWorkout, Workout } from "@/types";

const NO_LOCKED: LockedWorkout[] = [];

function shortDate(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatWeekRange(weekDates: string[]): string {
  return `${shortDate(weekDates[0])} – ${shortDate(weekDates[6])}`;
}

function getWeekTitle(weekDates: string[], today: string): string {
  const monday = weekDates[0];
  const thisMonday = getWeekDates(today)[0];
  if (monday === thisMonday) return "This week";
  if (monday === addDays(thisMonday, -7)) return "Last week";
  if (monday === addDays(thisMonday, 7)) return "Next week";
  return formatWeekRange(weekDates);
}

interface Options {
  initialDate?: string;
  /** Workouts the athlete can't see yet. A week containing one has no known total. */
  locked?: LockedWorkout[];
}

/** The selected day and its week, shared by the athlete and coach screens. */
export function useSchedule(workouts: Workout[], { initialDate, locked = NO_LOCKED }: Options = {}) {
  const today = toISODate(new Date());
  const [selectedDate, setSelectedDate] = useState(initialDate ?? today);

  const workoutByDate = useMemo(() => new Map(workouts.map((workout) => [workout.date, workout])), [workouts]);
  const weekDates = getWeekDates(selectedDate);
  const weekWorkouts = weekDates.flatMap((date) => workoutByDate.get(date) ?? []);
  const planned = sumMileage(weekWorkouts);
  const completed = weekWorkouts.reduce((total, workout) => total + getCompletedMiles(workout), 0);
  const hasHidden = locked.some((item) => weekDates.includes(item.date));
  const progress = hasHidden
    ? `${formatMiles(completed)} mi so far`
    : planned > 0
      ? `${formatMiles(completed)} of ${formatMiles(planned)} mi`
      : completed > 0 ? `${formatMiles(completed)} mi` : "Nothing planned";

  return {
    today,
    locked,
    selectedDate,
    setSelectedDate,
    workoutByDate,
    workout: workoutByDate.get(selectedDate),
    lockedDay: locked.find((item) => item.date === selectedDate),
    weekDates,
    weekTitle: getWeekTitle(weekDates, today),
    /** Miles for the week, such as "11 of 31 mi". */
    progress,
    completed,
    planned,
    longDate: fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
  };
}

export type Schedule = ReturnType<typeof useSchedule>;
