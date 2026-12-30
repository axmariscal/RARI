import type { Workout } from "@/types";
import { addDays, formatMiles } from "@/lib/mileage";
import { NEW_WORKOUT_FIELDS } from "@/lib/workout";

export type LongRunDay = "saturday" | "sunday";
export type QualityWorkoutCount = 0 | 1 | 2 | 3 | 4 | 5;
export type WorkoutCountMode = "preset" | "custom";

export interface WorkoutTemplateOptions {
  weekStart: string;
  weeklyMiles: number;
  qualityWorkouts: QualityWorkoutCount;
  workoutDays: number[];
  doubleThresholdDays?: number[];
  restDaysPerWeek: number;
  restDays?: number[];
  longRunDay: LongRunDay;
  athleteId: string;
}

/** Monday and Thursday workouts with a Saturday long run, which leaves Sunday easy or off. Days count from Monday. */
export const DEFAULT_WORKOUT_DAYS = [0, 3];
export const DEFAULT_LONG_RUN_DAY: LongRunDay = "saturday";

/** Miles to change by each week. Lower mileage changes more slowly, because the same few miles are a bigger jump. */
export function getBuildSteps(weeklyMiles: number): { gentle: number; faster: number } {
  const gentle = weeklyMiles < 30 ? 1 : weeklyMiles < 50 ? 2 : weeklyMiles < 70 ? 3 : 4;
  return { gentle, faster: gentle * 2 };
}

/** A steady month: on target, a little over, a little under, then on target again. */
export function getSteadyTargets(weeklyMiles: number, variation: number, weeks: number): number[] {
  return Array.from({ length: weeks }, (_, index) => {
    const change = [0, variation, -variation, 0][index % 4];
    return Math.min(120, Math.max(10, weeklyMiles + change));
  });
}

const WEEKLY_MILEAGE_TIERS = Array.from({ length: 23 }, (_, index) => 10 + index * 5);

export function getWeeklyMileageTiers(): number[] {
  return WEEKLY_MILEAGE_TIERS;
}

export function generateRestDayWorkouts(weekStart: string, athleteId: string): Workout[] {
  return Array.from({ length: 7 }, (_, day) => {
    const date = addDays(weekStart, day);
    return {
      id: `template-${athleteId}-${date}`,
      athlete_id: athleteId,
      date,
      activity_type: "rest" as const,
      planned_miles: null,
      notes: "",
      ...NEW_WORKOUT_FIELDS
    };
  });
}

export function generateWeeklyTemplate({
  weekStart,
  weeklyMiles,
  qualityWorkouts,
  workoutDays,
  doubleThresholdDays = [],
  restDaysPerWeek,
  restDays,
  longRunDay,
  athleteId
}: WorkoutTemplateOptions): Workout[] {
  if (!Number.isInteger(weeklyMiles) || weeklyMiles < 10 || weeklyMiles > 120) {
    throw new Error("Choose a weekly mileage from 10 to 120 miles.");
  }
  if (!Number.isInteger(restDaysPerWeek) || restDaysPerWeek < 0 || restDaysPerWeek > 7) {
    throw new Error("Choose between 0 and 7 rest days per week.");
  }
  if (
    restDays &&
    (
      new Set(restDays).size !== restDays.length ||
      restDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    )
  ) {
    throw new Error("Choose distinct rest days from Monday through Sunday.");
  }
  if (restDaysPerWeek === 7 || restDays?.length === 7) {
    return generateRestDayWorkouts(weekStart, athleteId);
  }
  if (
    workoutDays.length !== qualityWorkouts ||
    new Set(workoutDays).size !== workoutDays.length ||
    workoutDays.some((day) => !Number.isInteger(day) || day < 0 || day > 4)
  ) {
    throw new Error(`Choose ${qualityWorkouts} workout days from Monday through Friday.`);
  }
  if (restDays && (
    workoutDays.some((day) => restDays.includes(day)) ||
    restDays.includes(longRunDay === "saturday" ? 5 : 6)
  )) {
    throw new Error("Rest days cannot overlap with workout or long-run days.");
  }
  if (
    new Set(doubleThresholdDays).size !== doubleThresholdDays.length ||
    doubleThresholdDays.some((day) => !workoutDays.includes(day))
  ) {
    throw new Error("Double-threshold days must be selected from the workout days.");
  }

  const longRunIndex = longRunDay === "saturday" ? 5 : 6;
  const restDaySet = new Set(restDays ?? []);
  const targetRunDays = 7 - (restDays?.length ?? restDaysPerWeek);
  const runDays = new Map<number, "long" | "medium" | "quality" | "recovery">();
  runDays.set(longRunIndex, "long");
  workoutDays.forEach((day) => runDays.set(day, "quality"));
  if (runDays.size > targetRunDays) {
    throw new Error("There are more workout and long-run days than available days. Reduce workouts or rest days.");
  }
  const hasMediumRun = weeklyMiles >= 30;
  if (hasMediumRun && runDays.size < targetRunDays) {
    const mediumRunDay = [2, 1, 3, 0, 4].find((day) => !runDays.has(day) && !restDaySet.has(day));
    if (mediumRunDay !== undefined) runDays.set(mediumRunDay, "medium");
  }

  const recoveryPreference = hasMediumRun ? [0, 4, 1, 3, 2, 5, 6] : [1, 3, 0, 4, 2, 5, 6];
  const availableDays = recoveryPreference.filter((day) => day !== longRunIndex && !restDaySet.has(day));
  for (const day of availableDays) {
    if (runDays.size >= targetRunDays) break;
    if (!runDays.has(day)) runDays.set(day, "recovery");
  }

  const sortedDays = [...runDays.keys()].sort((a, b) => a - b);
  const longRunPosition = sortedDays.indexOf(longRunIndex);
  const longRunMiles = sortedDays.length === 1
    ? weeklyMiles
    : Math.min(weeklyMiles - (sortedDays.length - 1), Math.max(1, Math.round(weeklyMiles * 0.25)));
  const milesByDay = Array.from({ length: sortedDays.length }, () => 0);
  milesByDay[longRunPosition] = longRunMiles;
  let otherPositions = sortedDays.map((_, index) => index).filter((index) => index !== longRunPosition);
  let remainingMiles = weeklyMiles - longRunMiles;
  const mediumRunPosition = sortedDays.findIndex((day) => runDays.get(day) === "medium");
  if (mediumRunPosition !== -1) {
    // About 25% above an even share, so it is never shorter than the other weekday
    // runs. It stays within the long run whenever the number of run days allows.
    const evenShare = remainingMiles / otherPositions.length;
    const mediumRunMiles = Math.max(Math.ceil(evenShare), Math.min(longRunMiles, Math.round(evenShare * 1.25)));
    milesByDay[mediumRunPosition] = mediumRunMiles;
    remainingMiles -= mediumRunMiles;
    otherPositions = otherPositions.filter((position) => position !== mediumRunPosition);
  }
  if (otherPositions.length > 0) {
    const evenShare = Math.floor(remainingMiles / otherPositions.length);
    let remainder = remainingMiles - evenShare * otherPositions.length;
    otherPositions.forEach((position) => {
      milesByDay[position] = evenShare + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
    });
  }
  if (milesByDay.some((miles) => miles > Math.max(10, Math.ceil(weeklyMiles * 0.3)))) {
    throw new Error("The selected rest days leave too few run days for this mileage target. Choose fewer rest days or lower the weekly mileage.");
  }

  const doubleCount = weeklyMiles >= 105 ? 3 : weeklyMiles >= 85 ? 2 : weeklyMiles >= 65 ? 1 : 0;
  const doubleRunDays = sortedDays
    .filter((day) => runDays.get(day) === "recovery" || runDays.get(day) === "medium")
    .sort((a, b) => (runDays.get(a) === "recovery" ? -1 : 1) - (runDays.get(b) === "recovery" ? -1 : 1))
    .slice(0, doubleCount);
  const doubleDaySet = new Set(doubleRunDays);

  const runs = new Map(sortedDays.map((day, index) => {
    const miles = milesByDay[index];
    const type = runDays.get(day);
    const date = addDays(weekStart, day);
    let notes: string;

    if (type === "long") {
      notes = "Long run · relaxed aerobic effort.";
    } else if (type === "medium") {
      notes = "Medium-long run · steady, comfortable effort.";
    } else if (type === "quality") {
      notes = doubleThresholdDays.includes(day)
        ? "Double-threshold workout\nAM: Coach to add session details.\nPM: Coach to add session details."
        : "Workout · coach to add the session details.";
    } else {
      notes = "Recovery run · easy conversational effort.";
    }

    if (doubleDaySet.has(day)) {
      const morningMiles = Math.ceil(miles / 2);
      const eveningMiles = miles - morningMiles;
      notes += `\nAM: ${formatMiles(morningMiles)} mi easy\nPM: ${formatMiles(eveningMiles)} mi recovery`;
    }

    return [day, {
      id: `template-${athleteId}-${date}`,
      athlete_id: athleteId,
      date,
      activity_type: "run" as const,
      planned_miles: miles,
      notes,
      ...NEW_WORKOUT_FIELDS
    }] as const;
  }));

  return Array.from({ length: 7 }, (_, day) => {
    const date = addDays(weekStart, day);
    return runs.get(day) ?? {
      id: `template-${athleteId}-${date}`,
      athlete_id: athleteId,
      date,
      activity_type: "rest" as const,
      planned_miles: null,
      notes: "",
      ...NEW_WORKOUT_FIELDS
    };
  });
}
