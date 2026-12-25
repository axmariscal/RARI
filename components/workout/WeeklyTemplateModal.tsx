import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { GeneratorStepHeader, type GeneratorStep } from "@/components/workout/GeneratorStepHeader";
import { RestDayPicker } from "@/components/workout/RestDayPicker";
import { WorkoutDayPicker, type DoubleThresholdMode } from "@/components/workout/WorkoutDayPicker";
import { generateRestDayWorkouts, generateWeeklyTemplate, getWeeklyMileageTiers, type LongRunDay, type QualityWorkoutCount, type WorkoutCountMode } from "@/lib/scheduleTemplate";
import { formatMiles, fromISODate } from "@/lib/mileage";
import { getActivityLabel } from "@/lib/workout";
import type { Workout } from "@/types";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  visible: boolean;
  athleteId: string;
  weekStart: string;
  onClose: () => void;
  onApply: (workouts: Workout[]) => Promise<void>;
}

const mileageTiers = getWeeklyMileageTiers();

export function WeeklyTemplateModal({ visible, athleteId, weekStart, onClose, onApply }: Props) {
  const [weeklyMiles, setWeeklyMiles] = useState(30);
  const [qualityWorkouts, setQualityWorkouts] = useState<QualityWorkoutCount>(2);
  const [workoutCountMode, setWorkoutCountMode] = useState<WorkoutCountMode>("preset");
  const [customWorkoutCount, setCustomWorkoutCount] = useState("2");
  const [workoutDays, setWorkoutDays] = useState([0, 3]);
  const [doubleThresholdMode, setDoubleThresholdMode] = useState<DoubleThresholdMode>("none");
  const [doubleThresholdDays, setDoubleThresholdDays] = useState<number[]>([]);
  const [restDaysEnabled, setRestDaysEnabled] = useState(false);
  const [restDays, setRestDays] = useState<number[]>([]);
  const [longRunDay, setLongRunDay] = useState<LongRunDay>("sunday");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<GeneratorStep>(1);
  const restDaysPerWeek = restDaysEnabled ? restDays.length : 1;

  useEffect(() => {
    if (visible) {
      setError(null);
      setStep(1);
    }
  }, [visible]);

  const validCustomCount = workoutCountMode !== "custom" || /^[1-5]$/.test(customWorkoutCount);
  const validThresholdSelection = doubleThresholdMode === "none"
    ? doubleThresholdDays.length === 0
    : doubleThresholdMode === "single"
      ? doubleThresholdDays.length === 1
      : doubleThresholdDays.length === 2;
  const plan = useMemo(() => {
    if (restDaysPerWeek === 7) return { workouts: generateRestDayWorkouts(weekStart, athleteId), error: null };
    if (!validCustomCount) return { workouts: [], error: "Enter a whole number from 1 to 5 for custom workouts." };
    if (workoutDays.length !== qualityWorkouts) return { workouts: [], error: `Choose exactly ${qualityWorkouts} workout days.` };
    if (!validThresholdSelection) return { workouts: [], error: "Choose the selected number of double-threshold days." };
    try {
      return {
        workouts: generateWeeklyTemplate({
          weekStart,
          weeklyMiles,
          qualityWorkouts,
          workoutDays,
          doubleThresholdDays,
          restDaysPerWeek,
          restDays: restDaysEnabled ? restDays : undefined,
          longRunDay,
          athleteId
        }),
        error: null
      };
    } catch (caught) {
      return {
        workouts: [],
        error: getErrorMessage(caught, "Unable to generate this weekly template.")
      };
    }
  }, [
    weekStart,
    weeklyMiles,
    qualityWorkouts,
    workoutDays,
    doubleThresholdDays,
    restDaysPerWeek,
    restDaysEnabled,
    restDays,
    longRunDay,
    athleteId,
    validCustomCount,
    validThresholdSelection
  ]);
  const template = plan.workouts;
  const dayNames = useMemo(() => template.map((workout) => ({
    workout,
    label: fromISODate(workout.date).toLocaleDateString(undefined, { weekday: "short" })
  })), [template]);

  const apply = async () => {
    if (plan.error) {
      setError(plan.error);
      return;
    }
    if (restDaysPerWeek !== 7 && !validCustomCount) {
      setError("Enter a whole number from 1 to 5 for custom workouts.");
      return;
    }
    if (restDaysPerWeek !== 7 && workoutDays.length !== qualityWorkouts) {
      setError(`Choose exactly ${qualityWorkouts} workout days.`);
      return;
    }
    if (restDaysPerWeek !== 7 && !validThresholdSelection) {
      setError("Choose one or more workout days for the double-threshold option.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onApply(template);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to apply this weekly template."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close weekly template" />
        <View className="max-h-[92%] w-full flex-1 rounded-t-[32px] bg-white md:mx-auto md:w-full md:max-w-xl md:rounded-[32px]">
        <ScrollView className="flex-1" contentContainerClassName="px-6 pb-6 pt-5 md:p-8">
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-[#E8D8E1] md:hidden" />
          <Text className="text-2xl font-bold text-ink">Build this week</Text>
          <Text className="mt-1 text-sm leading-5 text-muted">Choose a starting point. You can edit any day after applying.</Text>
          <GeneratorStepHeader currentStep={step} />
          {step > 1 ? (
            <View className="mt-4 rounded-xl bg-[#FFF7FA] px-4 py-3">
              <Text className="text-xs font-medium text-muted">
                {restDaysPerWeek === 7
                  ? "Full rest week · 0 miles"
                  : `${weeklyMiles} mi · ${qualityWorkouts} workouts · ${restDaysEnabled ? `${restDays.length} selected rest ${restDays.length === 1 ? "day" : "days"}` : "Automatic rest days"} · Long run ${longRunDay === "saturday" ? "Saturday" : "Sunday"}`}
              </Text>
            </View>
          ) : null}

          {step === 1 ? (
            <View>
              <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Weekly mileage</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                {mileageTiers.map((miles) => {
                  const selected = weeklyMiles === miles;
                  return (
                    <Pressable
                      key={miles}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setWeeklyMiles(miles)}
                      className={`h-10 min-w-14 items-center justify-center rounded-full px-3 ${selected ? "bg-magenta" : "bg-[#F7EFF3]"}`}
                    >
                      <Text className={`text-sm font-semibold ${selected ? "text-white" : "text-ink"}`}>{miles}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {step === 2 ? (
            <View>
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
                      className={`flex-1 items-center rounded-2xl border px-4 py-3 ${selected ? "border-magenta bg-[#FFF0F7]" : restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6) ? "border-[#F0E2EA] bg-[#F8F4F6]" : "border-[#EBDCE5] bg-white"}`}
                    >
                      <Text className={`font-semibold capitalize ${selected ? "text-magenta" : restDaysEnabled && restDays.includes(day === "saturday" ? 5 : 6) ? "text-muted/50" : "text-ink"}`}>{day}</Text>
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
            </View>
          ) : null}

          {step === 3 ? <View className="mt-6 rounded-2xl bg-[#FFF7FA] p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-bold text-ink">Template preview</Text>
              <Text className="font-bold text-magenta">{plan.error ? "Complete selections" : `${formatMiles(template.reduce((sum, workout) => sum + (workout.planned_miles ?? 0), 0))} mi`}</Text>
            </View>
            {restDaysPerWeek === 7 ? <Text className="mt-3 text-sm text-muted">Full rest week · 0 miles</Text> : null}
            {template.length ? (
              <View className="mt-3 gap-2">
                {dayNames.map(({ workout, label }) => (
                  <View key={workout.date} className="flex-row items-start justify-between gap-3">
                    <Text className="w-10 text-sm font-semibold text-muted">{label}</Text>
                    <Text className="flex-1 text-sm leading-5 text-ink">{workout.activity_type === "run" ? workout.notes.split("\n")[0] : getActivityLabel(workout.activity_type)}</Text>
                    {workout.planned_miles !== null ? (
                      <Text className="text-sm font-semibold text-ink">{formatMiles(workout.planned_miles)} mi</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
            {weeklyMiles >= 65 ? <Text className="mt-3 text-xs leading-5 text-muted">Includes AM/PM split notes on selected higher-mileage days.</Text> : null}
            {doubleThresholdDays.length > 0 ? <Text className="mt-3 text-xs leading-5 text-muted">Selected double-threshold days are marked with AM/PM session notes.</Text> : null}
          </View> : null}

        </ScrollView>
        <View className="border-t border-[#F0E2EA] bg-white px-6 pb-6 pt-4 md:px-8">
          {error || (step > 1 ? plan.error : null) ? <Text accessibilityRole="alert" className="mb-3 text-sm text-red-600">{error ?? plan.error}</Text> : null}
          <View className="flex-row gap-3">
            {step === 1 ? (
              <Pressable disabled={saving} onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
                <Text className="font-semibold text-ink">Cancel</Text>
              </Pressable>
            ) : (
              <Pressable disabled={saving} onPress={() => { setError(null); setStep((current) => current === 3 ? 2 : 1); }} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
                <Text className="font-semibold text-ink">Back</Text>
              </Pressable>
            )}
            {step < 3 ? (
              <Pressable
                disabled={saving || (step === 2 && Boolean(plan.error))}
                accessibilityState={{ disabled: saving || (step === 2 && Boolean(plan.error)) }}
                onPress={() => {
                  setError(null);
                  if (step === 2 && plan.error) return;
                  setStep((current) => current === 1 ? 2 : 3);
                }}
                className={`h-12 flex-1 items-center justify-center rounded-full ${saving || (step === 2 && plan.error) ? "bg-[#D6C8D1]" : "bg-magenta"}`}
              >
                <Text className="font-semibold text-white">Continue</Text>
              </Pressable>
            ) : (
              <Pressable disabled={saving} onPress={() => void apply()} className="h-12 flex-1 items-center justify-center rounded-full bg-magenta">
                <Text className="font-semibold text-white">{saving ? "Applying…" : "Replace this week"}</Text>
              </Pressable>
            )}
          </View>
        </View>
        </View>
      </View>
    </Modal>
  );
}
