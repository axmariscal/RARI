import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { GeneratorStepHeader, type GeneratorStep } from "@/components/workout/GeneratorStepHeader";
import { RestDayPicker } from "@/components/workout/RestDayPicker";
import { WorkoutDayPicker, type DoubleThresholdMode } from "@/components/workout/WorkoutDayPicker";
import { addDays, formatMiles, fromISODate, getMonday, getMonthDates, getWeekDates } from "@/lib/mileage";
import { getActivityLabel } from "@/lib/workout";
import {
  DEFAULT_LONG_RUN_DAY,
  DEFAULT_WORKOUT_DAYS,
  generateWeeklyTemplate,
  generateRestDayWorkouts,
  getBuildSteps,
  getSteadyTargets,
  getWeeklyMileageTiers,
  type LongRunDay,
  type QualityWorkoutCount,
  type WorkoutCountMode
} from "@/lib/scheduleTemplate";
import type { Workout } from "@/types";
import { getErrorMessage } from "@/lib/errors";

type DateRangeMode = "four_weeks" | "calendar_month";
type MileageMode = "build" | "steady";
type BuildPace = "gentle" | "faster" | "custom";
type SteadyVariation = "none" | "gentle" | "faster";

interface Props {
  visible: boolean;
  athleteId: string;
  selectedDate: string;
  onClose: () => void;
  onApply: (rangeStart: string, rangeEnd: string, workouts: Workout[]) => Promise<void>;
}

const mileageTiers = getWeeklyMileageTiers();

export function MonthlyTemplateModal({ visible, athleteId, selectedDate, onClose, onApply }: Props) {
  const [dateRangeMode, setDateRangeMode] = useState<DateRangeMode>("four_weeks");
  const [mileageMode, setMileageMode] = useState<MileageMode>("build");
  const [weeklyMiles, setWeeklyMiles] = useState(30);
  const [buildPace, setBuildPace] = useState<BuildPace>("gentle");
  const [customIncrease, setCustomIncrease] = useState("2");
  const [steadyVariation, setSteadyVariation] = useState<SteadyVariation>("gentle");
  const [qualityWorkouts, setQualityWorkouts] = useState<QualityWorkoutCount>(2);
  const [workoutCountMode, setWorkoutCountMode] = useState<WorkoutCountMode>("preset");
  const [customWorkoutCount, setCustomWorkoutCount] = useState("2");
  const [workoutDays, setWorkoutDays] = useState(DEFAULT_WORKOUT_DAYS);
  const [doubleThresholdMode, setDoubleThresholdMode] = useState<DoubleThresholdMode>("none");
  const [doubleThresholdDays, setDoubleThresholdDays] = useState<number[]>([]);
  const [restDaysEnabled, setRestDaysEnabled] = useState(false);
  const [restDays, setRestDays] = useState<number[]>([]);
  const [startWorkoutWeek, setStartWorkoutWeek] = useState(1);
  const [longRunDay, setLongRunDay] = useState<LongRunDay>(DEFAULT_LONG_RUN_DAY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<GeneratorStep>(1);
  const [expandedWeeks, setExpandedWeeks] = useState<number[]>([]);
  const restDaysPerWeek = restDaysEnabled ? restDays.length : 1;
  const buildSteps = getBuildSteps(weeklyMiles);
  const variation = steadyVariation === "none" ? 0 : buildSteps[steadyVariation];
  const increase = buildPace === "custom" ? Number(customIncrease) : buildSteps[buildPace];

  const range = useMemo(() => {
    if (dateRangeMode === "four_weeks") {
      const start = getWeekDates(selectedDate)[0];
      return { start, weeks: 4, end: addDays(start, 27) };
    }

    const monthDates = getMonthDates(selectedDate);
    const actualDates = monthDates.filter((date): date is string => date !== null);
    const start = getMonday(actualDates[0]);
    const weeks = monthDates.length / 7;
    return { start, weeks, end: addDays(start, weeks * 7 - 1) };
  }, [dateRangeMode, selectedDate]);

  useEffect(() => {
    if (visible) {
      setError(null);
      setStep(1);
      setExpandedWeeks([]);
    }
  }, [visible]);

  const mileagePlan = useMemo(() => {
    if (restDaysPerWeek === 7) return { error: null, targets: Array.from({ length: range.weeks }, () => 0) };
    if (mileageMode === "build" && (!Number.isInteger(increase) || increase < 1)) {
      return { error: "Enter a whole-mile weekly increase of at least 1.", targets: [] };
    }

    const targets = mileageMode === "build"
      ? Array.from({ length: range.weeks }, (_, index) => weeklyMiles + increase * index)
      : getSteadyTargets(weeklyMiles, variation, range.weeks);
    if (targets.some((target) => target < 10 || target > 120)) {
      return {
        error: "Adjust the starting mileage or weekly change so every week stays between 10 and 120 miles.",
        targets
      };
    }
    return { error: null, targets };
  }, [range.weeks, mileageMode, weeklyMiles, increase, variation, restDaysPerWeek]);

  const plan = useMemo(() => {
    if (mileagePlan.error) return { error: mileagePlan.error, targets: mileagePlan.targets, workouts: [] };
    if (restDaysPerWeek === 7) {
      return {
        error: null,
        targets: mileagePlan.targets,
        workouts: Array.from({ length: range.weeks }, (_, index) =>
          generateRestDayWorkouts(addDays(range.start, index * 7), athleteId)
        ).flat()
      };
    }
    if (workoutCountMode === "custom" && !/^[1-5]$/.test(customWorkoutCount)) {
      return { error: "Enter a whole number from 1 to 5 for custom workouts.", targets: mileagePlan.targets, workouts: [] };
    }
    if (workoutDays.length !== qualityWorkouts) {
      return { error: `Choose exactly ${qualityWorkouts} workout days.`, targets: mileagePlan.targets, workouts: [] };
    }
    if (
      (doubleThresholdMode === "single" && doubleThresholdDays.length !== 1) ||
      (doubleThresholdMode === "double" && doubleThresholdDays.length !== 2)
    ) {
      return { error: `Choose ${doubleThresholdMode === "single" ? "one" : "two"} workout days for the double-threshold option.`, targets: mileagePlan.targets, workouts: [] };
    }

    try {
      const workouts = mileagePlan.targets.flatMap((miles, index) => generateWeeklyTemplate({
        weekStart: addDays(range.start, index * 7),
        weeklyMiles: miles,
        qualityWorkouts: index + 1 >= startWorkoutWeek ? qualityWorkouts : 0,
        workoutDays: index + 1 >= startWorkoutWeek ? workoutDays : [],
        doubleThresholdDays: index + 1 >= startWorkoutWeek ? doubleThresholdDays : [],
        restDaysPerWeek,
        restDays: restDaysEnabled ? restDays : undefined,
        longRunDay,
        athleteId
      }));
      return { error: null, targets: mileagePlan.targets, workouts };
    } catch (caught) {
      return {
        error: getErrorMessage(caught, "Unable to generate this monthly template."),
        targets: mileagePlan.targets,
        workouts: []
      };
    }
  }, [
    range.start,
    mileagePlan,
    workoutDays,
    qualityWorkouts,
    workoutCountMode,
    customWorkoutCount,
    doubleThresholdMode,
    doubleThresholdDays,
    restDaysPerWeek,
    restDaysEnabled,
    restDays,
    startWorkoutWeek,
    longRunDay,
    athleteId
  ]);

  const apply = async () => {
    if (plan.error) {
      setError(plan.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onApply(range.start, range.end, plan.workouts);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to apply this monthly template."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close monthly template" fill>
        <ScrollView keyboardShouldPersistTaps="handled" className="flex-1 rounded-t-[32px]" contentContainerClassName="px-6 pb-6 pt-5 md:p-8">
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-track md:hidden" />
          <Text className="text-2xl font-bold text-ink">Build a month</Text>
          <Text className="mt-1 text-sm leading-5 text-muted">Create a month-long starting plan, then edit any day on the calendar.</Text>
          <GeneratorStepHeader currentStep={step} />
          {step > 1 ? (
            <View className="mt-4 rounded-xl bg-panel px-4 py-3">
              <Text className="text-xs font-medium text-muted">
                {restDaysPerWeek === 7
                  ? "Full rest weeks · 0 miles"
                  : `${dateRangeMode === "four_weeks" ? "Four weeks" : "Calendar month"} · ${mileageMode === "build" ? `Build +${increase} mi/week` : variation ? `Hold ±${variation} mi` : "Hold steady"} · ${qualityWorkouts} workouts · ${restDaysEnabled ? `${restDays.length} selected rest ${restDays.length === 1 ? "day" : "days"}` : "Automatic rest days"}`}
              </Text>
            </View>
          ) : null}

          {step === 1 ? (
            <>
          <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Schedule dates</Text>
          <View className="flex-row gap-2">
            {([
              ["four_weeks", "Four weeks"],
              ["calendar_month", "Calendar month"]
            ] as const).map(([mode, label]) => {
              const selected = dateRangeMode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDateRangeMode(mode)}
                  className={`flex-1 items-center rounded-2xl border px-3 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text className="mt-2 text-xs leading-5 text-muted">
            {dateRangeMode === "four_weeks"
              ? "Starts on Monday of the currently shown week."
              : "Fills the full calendar weeks shown, including nearby dates outside the month."}
          </Text>
          <Text className="mt-1 text-xs leading-5 text-muted">
            {fromISODate(range.start).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            {" – "}
            {fromISODate(range.end).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </Text>

          <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Weekly mileage plan</Text>
          <View className="flex-row gap-2">
            {([
              ["build", "Build up"],
              ["steady", "Hold steady"]
            ] as const).map(([mode, label]) => {
              const selected = mileageMode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setMileageMode(mode)}
                  className={`flex-1 items-center rounded-2xl border px-3 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="mb-3 mt-5 text-sm font-semibold text-ink">Starting weekly mileage</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {mileageTiers.map((miles) => {
              const selected = weeklyMiles === miles;
              return (
                <Pressable
                  key={miles}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setWeeklyMiles(miles)}
                  className={`h-10 min-w-14 items-center justify-center rounded-full px-3 ${selected ? "bg-primary" : "bg-control"}`}
                >
                  <Text className={`text-sm font-semibold ${selected ? "text-white" : "text-ink"}`}>{miles}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {mileageMode === "build" ? (
            <>
              <Text className="mb-3 mt-5 text-sm font-semibold text-ink">How fast to build</Text>
              <View className="flex-row gap-2">
                {(["gentle", "faster", "custom"] as const).map((pace) => {
                  const selected = buildPace === pace;
                  return (
                    <Pressable
                      key={pace}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setBuildPace(pace)}
                      className={`flex-1 items-center rounded-2xl border px-3 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                    >
                      <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{{ gentle: "Gentle", faster: "Faster", custom: "Custom" }[pace]}</Text>
                      <Text className={`mt-0.5 text-sm ${selected ? "text-accent" : "text-muted"}`}>{pace === "custom" ? "You choose" : `+${buildSteps[pace]} mi`}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text className="mt-2 text-xs leading-5 text-muted">Added each week. Lower mileage builds more slowly.</Text>
              {buildPace === "custom" ? (
                <View className="mt-3 flex-row items-center rounded-2xl border border-line-strong bg-panel px-4">
                  <TextInput
                    value={customIncrease}
                    onChangeText={setCustomIncrease}
                    keyboardType="number-pad"
                    placeholder="Miles added each week"
                    className="min-h-12 flex-1 text-[16px] text-ink"
                    accessibilityLabel="Custom weekly mileage increase"
                  />
                  <Text className="font-semibold text-muted">mi/week</Text>
                </View>
              ) : null}
            </>
          ) : (
            <>
              <Text className="mb-3 mt-5 text-sm font-semibold text-ink">Weekly mileage variation</Text>
              <View className="flex-row gap-2">
                {(["none", "gentle", "faster"] as const).map((option) => {
                  const selected = steadyVariation === option;
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSteadyVariation(option)}
                      className={`flex-1 items-center rounded-2xl border px-3 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                    >
                      <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{option === "none" ? "Same" : `±${buildSteps[option]} mi`}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text className="mt-2 text-xs leading-5 text-muted">
                {variation === 0
                  ? "Each week stays at the selected mileage target."
                  : "Weeks go a little over, then a little under. Lower mileage changes less."}
              </Text>
            </>
          )}
            </>
          ) : null}

          {step === 2 ? (
            <>
          {restDaysPerWeek < 7 ? (
            <>
              <WorkoutDayPicker
                count={qualityWorkouts}
                countMode={workoutCountMode}
                customCountValue={customWorkoutCount}
                selectedDays={workoutDays}
                disabledDays={restDaysEnabled ? restDays : []}
                doubleThresholdMode={doubleThresholdMode}
                doubleThresholdDays={doubleThresholdDays}
                doubleThresholdCollapsible
                onCountChange={(count, mode) => {
                  setQualityWorkouts(count);
                  setWorkoutCountMode(mode);
                }}
                onCustomCountChange={setCustomWorkoutCount}
                onDaysChange={setWorkoutDays}
                onDoubleThresholdModeChange={setDoubleThresholdMode}
                onDoubleThresholdDaysChange={setDoubleThresholdDays}
              />

              {qualityWorkouts > 0 ? (
                <>
                  <Text className="mb-1 mt-6 text-sm font-semibold text-ink">Start quality workouts in week</Text>
                  <Text className="mb-3 text-xs leading-5 text-muted">Long runs and easy mileage start in week 1; selected workout days begin in the chosen week.</Text>
                  <View className="flex-row gap-2">
                    {([1, 2, 3, 4] as const).map((week) => {
                      const selected = startWorkoutWeek === week;
                      return (
                        <Pressable
                          key={week}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => setStartWorkoutWeek(week)}
                          className={`flex-1 items-center rounded-xl border py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                        >
                          <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{week}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Long run day</Text>
              <View className="flex-row gap-2">
                {(["saturday", "sunday"] as const).map((day) => {
                  const selected = longRunDay === day;
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6) }}
                      disabled={restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6)}
                      onPress={() => setLongRunDay(day)}
                      className={`flex-1 items-center rounded-2xl border px-4 py-3 ${selected ? "border-accent bg-accent-soft" : restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6) ? "border-line bg-control" : "border-line-strong bg-surface"}`}
                    >
                      <Text className={`font-semibold capitalize ${selected ? "text-accent" : restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6) ? "text-faint" : "text-ink"}`}>{day}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
          <RestDayPicker
            enabled={restDaysEnabled}
            selectedDays={restDays}
            unavailableDays={[...workoutDays, longRunDay === "saturday" ? 5 : 6]}
            onEnabledChange={setRestDaysEnabled}
            onSelectedDaysChange={setRestDays}
          />
            </>
          ) : null}

          {step === 3 ? (
            <View>
              <View className="mb-4 rounded-2xl bg-panel p-4">
                <Text className="font-bold text-ink">Schedule dates</Text>
                <Text className="mt-2 text-sm leading-5 text-muted">
                  {fromISODate(range.start).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  {" – "}
                  {fromISODate(range.end).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  {" · Existing plans in this date range will be replaced."}
                </Text>
              </View>
              <View className="mt-6 rounded-2xl bg-panel p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-bold text-ink">Monthly preview</Text>
                  <Text className="font-bold text-accent">
                    {plan.error ? "Review options" : `${formatMiles(plan.workouts.reduce((sum, workout) => sum + (workout.planned_miles ?? 0), 0))} mi total`}
                  </Text>
                </View>
                <View className="mt-3 gap-2">
                  {plan.targets.map((miles, index) => (
                    <View key={index} className="overflow-hidden rounded-xl border border-line-strong bg-surface">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Week ${index + 1}, ${expandedWeeks.includes(index) ? "hide" : "show"} daily schedule`}
                        accessibilityState={{ expanded: expandedWeeks.includes(index) }}
                        onPress={() => setExpandedWeeks((current) => current.includes(index)
                          ? current.filter((week) => week !== index)
                          : [...current, index])}
                        className="flex-row items-center justify-between gap-3 px-3 py-3"
                      >
                        <View className="flex-1">
                          <Text className="text-sm font-semibold text-ink">Week {index + 1}</Text>
                          <Text className="mt-1 text-xs text-muted">
                            {restDaysPerWeek === 7 ? "Full rest" : qualityWorkouts === 0 ? "No quality workouts" : index + 1 >= startWorkoutWeek ? "Quality workouts" : "Base runs"}
                            {" · "}
                            {fromISODate(addDays(range.start, index * 7)).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                            {"–"}
                            {fromISODate(addDays(range.start, index * 7 + 6)).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </Text>
                        </View>
                        <Text className="text-sm font-semibold text-ink">{miles} mi</Text>
                        <Text className="text-lg font-semibold text-accent">{expandedWeeks.includes(index) ? "−" : "+"}</Text>
                      </Pressable>
                      {expandedWeeks.includes(index) ? (
                        <View className="border-t border-line-strong px-3 py-2">
                          {Array.from({ length: 7 }, (_, dayIndex) => {
                            const date = addDays(range.start, index * 7 + dayIndex);
                            const workout = plan.workouts.find((item) => item.date === date);
                            return (
                              <View key={date} className="flex-row items-center gap-3 py-2">
                                <Text className="w-16 text-xs font-semibold text-muted">
                                  {fromISODate(date).toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}
                                </Text>
                                <Text numberOfLines={1} className="flex-1 text-xs text-ink">
                                  {workout
                                    ? workout.activity_type === "run"
                                      ? workout.notes.split("\n")[0]
                                      : getActivityLabel(workout.activity_type)
                                    : "No workout planned"}
                                </Text>
                                <Text className="text-xs font-semibold text-ink">
                                  {workout?.planned_miles !== null && workout?.planned_miles !== undefined
                                    ? `${formatMiles(workout.planned_miles)} mi`
                                    : ""}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
                {plan.targets.some((miles) => miles >= 65) ? (
                  <Text className="mt-3 text-xs leading-5 text-muted">65+ mile weeks include AM/PM split notes on selected days.</Text>
                ) : null}
                {doubleThresholdDays.length > 0 ? <Text className="mt-3 text-xs leading-5 text-muted">Selected double-threshold days are marked with AM/PM session notes.</Text> : null}
              </View>
            </View>
          ) : null}

        </ScrollView>
        <View className="border-t border-line px-6 pb-6 pt-4 md:px-8">
          {error || (step === 1 ? mileagePlan.error : step === 2 ? plan.error : null) ? (
            <Text accessibilityRole="alert" className="mb-3 text-sm text-danger">{error ?? (step === 1 ? mileagePlan.error : plan.error)}</Text>
          ) : null}
          <View className="flex-row gap-3">
            {step === 1 ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
                <Text className="font-semibold text-ink">Cancel</Text>
              </Pressable>
            ) : (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setError(null); setStep((current) => current === 3 ? 2 : 1); }} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
                <Text className="font-semibold text-ink">Back</Text>
              </Pressable>
            )}
            {step < 3 ? (
              <Pressable
                accessibilityRole="button"
                disabled={saving || Boolean(step === 1 ? mileagePlan.error : plan.error)}
                accessibilityState={{ disabled: saving || Boolean(step === 1 ? mileagePlan.error : plan.error) }}
                onPress={() => {
                  setError(null);
                  if (step === 1 && mileagePlan.error) return;
                  if (step === 2 && plan.error) return;
                  setStep((current) => current === 1 ? 2 : 3);
                }}
                className={`h-12 flex-1 items-center justify-center rounded-full ${saving || (step === 1 ? mileagePlan.error : plan.error) ? "bg-disabled" : "bg-primary"}`}
              >
                <Text className="font-semibold text-white">Continue</Text>
              </Pressable>
            ) : (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void apply()} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
                <Text className="font-semibold text-white">{saving ? "Applying…" : "Replace schedule"}</Text>
              </Pressable>
            )}
          </View>
        </View>
    </BottomSheet>
  );
}
