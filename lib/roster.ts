import { addDays, formatMiles, fromISODate, getMonday, getWeekDates } from "@/lib/mileage";
import { getWeeksOnPlan } from "@/lib/progress";
import { getCompletedMiles, getWorkoutTitle, hasWorkoutPlan } from "@/lib/workout";
import type { AthleteReport, ReportKind, Workout } from "@/types";

export type StatusKind = "report" | "missed" | "hard" | "note" | "thisWeek" | "nextWeek" | "fine";

export interface RosterStatus {
  kind: StatusKind;
  label: string;
  needsAttention: boolean;
  /** Higher sorts first. */
  priority: number;
  /** The day to open, when the status is about one. */
  date?: string;
  /** The days of the missed runs, when that's what the status is about. */
  missedDates?: string[];
}

/** Injury, illness, missed runs or a run that felt too hard, as opposed to planning jobs and notes. */
export function needsCare({ kind }: RosterStatus): boolean {
  return kind === "report" || kind === "missed" || kind === "hard";
}

const REPORT_LABELS: Record<ReportKind, string> = { injury: "Injured", illness: "Sick", away: "Away" };
const HARD_TITLES = ["Workout", "Double-threshold workout"];

export function getReportLabel(kind: ReportKind): string {
  return REPORT_LABELS[kind];
}

export function hasPlanBetween(workouts: Workout[], start: string, end: string): boolean {
  return workouts.some((workout) => workout.date >= start && workout.date <= end && hasWorkoutPlan(workout));
}

/** From Thursday, the week is far enough along to plan the next one. */
export function isTimeToPlanNextWeek(today: string): boolean {
  return (fromISODate(today).getDay() + 6) % 7 >= 3;
}

function describeToday(workout?: Workout): string {
  if (!workout) return "Nothing today";
  if (workout.completed_at) return `✓ Ran ${formatMiles(getCompletedMiles(workout))} mi today`;
  return `Today: ${getWorkoutTitle(workout)}${workout.planned_miles !== null ? `, ${formatMiles(workout.planned_miles)} mi` : ""}`;
}

function weekday(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { weekday: "long" });
}

interface Context {
  connected: boolean;
  /** The athlete's open report, if any. */
  report?: AthleteReport;
  excusedWeeks: string[];
}

/**
 * What a coach should know about an athlete at a glance, most urgent first.
 * Athletes without an account can't log runs, so theirs never count as unlogged.
 */
export function getRosterStatus(workouts: Workout[], today: string, { connected, report, excusedWeeks }: Context): RosterStatus {
  if (report && !report.acknowledged_at) {
    return { kind: "report", label: `${getReportLabel(report.kind)}${report.note ? `: ${report.note}` : ""}`, needsAttention: true, priority: report.kind === "away" ? 60 : 200 };
  }

  const recent = workouts.filter((workout) => workout.date >= addDays(today, -7) && workout.date <= today);
  const unlogged = connected && !report
    ? recent.filter((workout) =>
        workout.activity_type === "run" &&
        workout.planned_miles !== null &&
        !workout.completed_at &&
        workout.date < today &&
        !excusedWeeks.includes(getMonday(workout.date))
      )
    : [];
  // One missed run is normal. Two or more in a week is worth a look.
  if (unlogged.length > 1) {
    return { kind: "missed", label: `${unlogged.length} runs not logged`, needsAttention: true, priority: 100 + unlogged.length, missedDates: unlogged.map((workout) => workout.date) };
  }

  const unanswered = recent.filter((workout) => workout.completed_at && !workout.coach_reply);
  const tooHard = unanswered.find((workout) => workout.effort === 5 && !HARD_TITLES.includes(getWorkoutTitle(workout)));
  if (tooHard) return { kind: "hard", label: `${weekday(tooHard.date)}’s run felt all out`, needsAttention: true, priority: 90, date: tooHard.date };

  const week = getWeekDates(today);
  if (!hasPlanBetween(workouts, week[0], week[6])) return { kind: "thisWeek", label: "No plan this week", needsAttention: true, priority: 50 };

  const noted = unanswered.find((workout) => workout.athlete_note);
  if (noted) return { kind: "note", label: `Note on ${weekday(noted.date)}’s run`, needsAttention: true, priority: 45, date: noted.date };

  if (isTimeToPlanNextWeek(today) && !hasPlanBetween(workouts, addDays(week[0], 7), addDays(week[6], 7))) {
    return { kind: "nextWeek", label: "Next week isn’t planned", needsAttention: true, priority: 40, date: addDays(week[0], 7) };
  }

  const label = report
    ? getReportLabel(report.kind)
    : !connected ? "Not connected yet"
      : unlogged.length ? "1 run not logged"
        : describeToday(workouts.find((workout) => workout.date === today));
  return { kind: "fine", label, needsAttention: false, priority: 0 };
}

export interface Win {
  label: string;
  /** A run the coach hasn't replied to yet, so it can be praised in one tap. */
  workout?: Workout;
}

/** Something worth praising this week, or null. */
export function getWin(workouts: Workout[], today: string, excusedWeeks: string[]): Win | null {
  const monday = getMonday(today);
  const completed = workouts
    .filter((workout) => workout.completed_at && workout.date >= monday && workout.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!completed.length) return null;
  const workout = completed.find((item) => !item.coach_reply);

  const longest = completed.reduce((best, item) => getCompletedMiles(item) > getCompletedMiles(best) ? item : best);
  const before = workouts.filter((item) => item.completed_at && item.date < monday && item.date >= addDays(monday, -42));
  if (before.length >= 4 && before.every((item) => getCompletedMiles(item) < getCompletedMiles(longest))) {
    return { label: `Longest run in 6 weeks: ${formatMiles(getCompletedMiles(longest))} mi`, workout };
  }
  const weeks = getWeeksOnPlan(workouts, excusedWeeks, today);
  if (weeks >= 4 && weeks % 4 === 0) return { label: `${weeks} weeks on plan`, workout };
  const due = workouts.filter((item) => item.activity_type === "run" && item.planned_miles !== null && item.date >= monday && item.date <= today);
  const missed = due.some((item) => !item.completed_at && item.date < today);
  if (!missed && completed.length >= 2) return { label: `${completed.length} for ${completed.length} this week`, workout };
  return null;
}
