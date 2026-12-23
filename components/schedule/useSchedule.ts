import { useState } from "react";
import { addDays, formatMiles, fromISODate, getWeekDates, sumMileage, toISODate } from "@/lib/mileage";
import { getCompletedMiles } from "@/lib/workout";
import type { ScheduleView, Workout } from "@/types";

function summarize(workouts: Workout[]) {
  return {
    planned: sumMileage(workouts),
    completed: workouts.reduce((total, workout) => total + getCompletedMiles(workout), 0),
    runs: workouts.filter((workout) => workout.activity_type === "run" && workout.planned_miles !== null).length
  };
}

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

/** Date, view and totals shared by the athlete and coach schedules. */
export function useSchedule(workouts: Workout[], initialView: ScheduleView) {
  const today = toISODate(new Date());
  const [view, setView] = useState<ScheduleView>(initialView);
  const [selectedDate, setSelectedDate] = useState(today);

  const workoutByDate = new Map(workouts.map((workout) => [workout.date, workout]));
  const workout = workoutByDate.get(selectedDate);
  const weekDates = getWeekDates(selectedDate);
  const week = summarize(workouts.filter((item) => item.date >= weekDates[0] && item.date <= weekDates[6]));
  const month = summarize(workouts.filter((item) => item.date.slice(0, 7) === selectedDate.slice(0, 7)));

  const openDay = (date: string) => {
    setSelectedDate(date);
    setView("day");
  };
  const navigate = (direction: number) => {
    if (view === "month") {
      const date = fromISODate(selectedDate);
      date.setDate(1);
      date.setMonth(date.getMonth() + direction);
      setSelectedDate(toISODate(date));
      return;
    }
    setSelectedDate(addDays(selectedDate, direction * (view === "week" ? 7 : 1)));
  };

  const longDate = fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const range = view === "month" ? month : week;
  const progress = range.planned > 0
    ? `${formatMiles(range.completed)} of ${formatMiles(range.planned)} mi`
    : range.completed > 0 ? `${formatMiles(range.completed)} mi run` : "nothing planned";
  const summary = view === "month"
    ? `${fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", year: "numeric" })} · ${progress}`
    : view === "week"
      ? `${getWeekTitle(weekDates, today)} · ${progress}`
      : `${selectedDate === today ? "Today, " : ""}${longDate}`;

  return { today, view, setView, selectedDate, setSelectedDate, openDay, navigate, workoutByDate, workout, weekDates, week, longDate, summary };
}

export type Schedule = ReturnType<typeof useSchedule>;
