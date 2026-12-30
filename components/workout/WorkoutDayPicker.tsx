import { useState } from "react";
import { LayoutAnimation, Platform, Pressable, Text, TextInput, UIManager, View } from "react-native";
import { DEFAULT_WORKOUT_DAYS, type QualityWorkoutCount, type WorkoutCountMode } from "@/lib/scheduleTemplate";

export type DoubleThresholdMode = "none" | "single" | "double";

interface Props {
  count: QualityWorkoutCount;
  countMode: WorkoutCountMode;
  customCountValue: string;
  selectedDays: number[];
  disabledDays?: number[];
  doubleThresholdMode: DoubleThresholdMode;
  doubleThresholdDays: number[];
  doubleThresholdCollapsible?: boolean;
  onCountChange: (count: QualityWorkoutCount, mode: WorkoutCountMode) => void;
  onCustomCountChange: (value: string) => void;
  onDaysChange: (days: number[]) => void;
  onDoubleThresholdModeChange: (mode: DoubleThresholdMode) => void;
  onDoubleThresholdDaysChange: (days: number[]) => void;
}

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const presetDays: Record<0 | 1 | 2 | 3, number[]> = {
  0: [],
  1: [0],
  2: DEFAULT_WORKOUT_DAYS,
  3: [0, 2, 4]
};

export function WorkoutDayPicker({
  count,
  countMode,
  customCountValue,
  selectedDays,
  disabledDays = [],
  doubleThresholdMode,
  doubleThresholdDays,
  doubleThresholdCollapsible = false,
  onCountChange,
  onCustomCountChange,
  onDaysChange,
  onDoubleThresholdModeChange,
  onDoubleThresholdDaysChange
}: Props) {
  const [thresholdOptionsExpanded, setThresholdOptionsExpanded] = useState(false);

  const setWorkoutCount = (nextCount: QualityWorkoutCount, mode: WorkoutCountMode, nextDays: number[]) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onCountChange(nextCount, mode);
    onDaysChange(nextDays);
    reconcileThresholdDays(nextDays);
  };

  const reconcileThresholdDays = (nextWorkoutDays: number[]) => {
    let nextMode = doubleThresholdMode;
    let nextThresholdDays = doubleThresholdDays.filter((day) => nextWorkoutDays.includes(day));

    if (nextWorkoutDays.length === 0) {
      nextMode = "none";
      nextThresholdDays = [];
    } else if (nextMode === "single") {
      if (nextThresholdDays.length !== 1) nextThresholdDays = [nextThresholdDays[0] ?? nextWorkoutDays[0]];
    } else if (nextMode === "double") {
      if (nextWorkoutDays.length === 1) {
        nextMode = "single";
        nextThresholdDays = [nextThresholdDays[0] ?? nextWorkoutDays[0]];
      } else {
        nextThresholdDays = nextThresholdDays.slice(0, 2);
        for (const day of nextWorkoutDays) {
          if (nextThresholdDays.length === 2) break;
          if (!nextThresholdDays.includes(day)) nextThresholdDays.push(day);
        }
      }
    }

    onDoubleThresholdModeChange(nextMode);
    onDoubleThresholdDaysChange(nextThresholdDays);
  };

  const setCustomCountValue = (value: string) => {
    onCustomCountChange(value);
    if (!/^[1-5]$/.test(value)) return;
    const nextCount = Number(value) as QualityWorkoutCount;
    setWorkoutCount(nextCount, "custom", selectedDays.slice(0, nextCount));
  };

  const toggleWorkoutDay = (day: number) => {
    const nextDays = selectedDays.includes(day)
      ? selectedDays.filter((selectedDay) => selectedDay !== day)
      : [...selectedDays, day].sort((a, b) => a - b);
    onDaysChange(nextDays);
    reconcileThresholdDays(nextDays);
  };

  const chooseDoubleThresholdMode = (mode: DoubleThresholdMode) => {
    onDoubleThresholdModeChange(mode);
    if (mode === "none") {
      onDoubleThresholdDaysChange([]);
    } else if (mode === "single") {
      onDoubleThresholdDaysChange(doubleThresholdDays.length === 1 && selectedDays.includes(doubleThresholdDays[0])
        ? doubleThresholdDays
        : selectedDays.slice(0, 1));
    } else {
      const selected = doubleThresholdDays.filter((day) => selectedDays.includes(day)).slice(0, 2);
      for (const day of selectedDays) {
        if (selected.length === 2) break;
        if (!selected.includes(day)) selected.push(day);
      }
      onDoubleThresholdDaysChange(selected);
    }
  };

  const toggleDoubleThresholdDay = (day: number) => {
    if (doubleThresholdMode === "single") {
      onDoubleThresholdDaysChange([day]);
      return;
    }
    if (doubleThresholdDays.includes(day)) {
      onDoubleThresholdDaysChange(doubleThresholdDays.filter((selectedDay) => selectedDay !== day));
    } else if (doubleThresholdDays.length < 2) {
      onDoubleThresholdDaysChange([...doubleThresholdDays, day].sort((a, b) => a - b));
    }
  };

  const doubleThresholdControls = (
    <>
      <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Double-threshold days</Text>
      <View className="flex-row gap-2">
        {([
          ["none", "0"],
          ["single", "1"],
          ["double", "2"]
        ] as const).map(([mode, label]) => {
          const selected = doubleThresholdMode === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => chooseDoubleThresholdMode(mode)}
              disabled={mode === "double" && selectedDays.length < 2}
              className={`flex-1 items-center rounded-2xl border px-3 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
            >
              <Text className={`font-semibold ${selected ? "text-accent" : "text-ink"}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {doubleThresholdMode !== "none" ? (
        <>
          <Text className="mb-3 mt-2 text-xs leading-5 text-muted">
            Choose {doubleThresholdMode === "single" ? "one" : "two"} days from your selected workout days.
          </Text>
          <View className="flex-row gap-2">
            {selectedDays.map((day) => {
              const selected = doubleThresholdDays.includes(day);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${weekdays[day]} double-threshold day`}
                  accessibilityState={{ selected }}
                  onPress={() => toggleDoubleThresholdDay(day)}
                  className={`flex-1 items-center rounded-xl border py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-xs font-semibold ${selected ? "text-accent" : "text-ink"}`}>{weekdays[day].slice(0, 3)}</Text>
                </Pressable>
              );
            })}
          </View>
          {doubleThresholdMode === "single" && doubleThresholdDays.length !== 1 ? (
            <Text className="mt-2 text-xs font-medium text-accent">Choose one workout day.</Text>
          ) : null}
          {doubleThresholdMode === "double" && doubleThresholdDays.length !== 2 ? (
            <Text className="mt-2 text-xs font-medium text-accent">Choose two workout days.</Text>
          ) : null}
        </>
      ) : null}
    </>
  );

  return (
    <View>
      <Text className="mb-3 mt-6 text-sm font-semibold text-ink">Workouts per week</Text>
      <View className="flex-row gap-2">
        {([0, 1, 2, 3] as const).map((option) => {
          const selected = countMode === "preset" && count === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                if (countMode === "preset" && count === option) return;
                setWorkoutCount(option, "preset", presetDays[option]);
              }}
              className={`flex-1 items-center rounded-2xl border px-2 py-3 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
            >
              <Text className={`font-semibold ${selected ? "text-accent" : "text-ink"}`}>{option}</Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: countMode === "custom" }}
          onPress={() => {
            if (countMode === "custom") return;
            const customCount = /^[1-5]$/.test(customCountValue) ? Number(customCountValue) : Math.max(1, count);
            onCustomCountChange(String(customCount));
            setWorkoutCount(customCount as QualityWorkoutCount, "custom", selectedDays.slice(0, customCount));
          }}
          className={`items-center rounded-2xl border px-4 py-3 ${countMode === "custom" ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
        >
          <Text className={`font-semibold ${countMode === "custom" ? "text-accent" : "text-ink"}`}>Custom</Text>
        </Pressable>
      </View>

      {countMode === "custom" ? (
        <View className="mt-3 flex-row items-center rounded-2xl border border-line-strong bg-panel px-4">
          <TextInput
            value={customCountValue}
            onChangeText={setCustomCountValue}
            keyboardType="number-pad"
            maxLength={1}
            placeholder="1–5"
            className="min-h-12 flex-1 text-[16px] text-ink"
            accessibilityLabel="Custom workouts per week"
          />
          <Text className="font-semibold text-muted">days/week</Text>
        </View>
      ) : null}
      {countMode === "custom" && !/^[1-5]$/.test(customCountValue) ? (
        <Text className="mt-2 text-xs font-medium text-accent">Enter a whole number from 1 to 5.</Text>
      ) : null}
      {count === 0 ? (
        <Text className="mt-3 text-xs leading-5 text-muted">The template still includes long runs and easy mileage, but no quality workouts.</Text>
      ) : null}

      {count > 0 ? (
        <View>
          <Text className="mb-1 mt-6 text-sm font-semibold text-ink">Workout days</Text>
          <Text className="mb-3 text-xs leading-5 text-muted">
            {selectedDays.length} of {count} selected. Choose your preferred weekdays.
          </Text>
          <View className="flex-row gap-2">
            {weekdays.map((day, index) => {
              const selected = selectedDays.includes(index);
              const disabled = disabledDays.includes(index) && !selected;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={day}
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => toggleWorkoutDay(index)}
                  className={`flex-1 items-center rounded-xl border py-3 ${selected ? "border-accent bg-accent-soft" : disabled ? "border-line bg-control" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-xs font-semibold ${selected ? "text-accent" : disabled ? "text-faint" : "text-ink"}`}>{day.slice(0, 3)}</Text>
                </Pressable>
              );
            })}
          </View>
          {disabledDays.length > 0 ? (
            <Text className="mt-2 text-xs leading-5 text-muted">Days selected as rest days are unavailable for workouts.</Text>
          ) : null}
          {selectedDays.length < count ? (
            <Text className="mt-2 text-xs font-medium text-accent">Select {count - selectedDays.length} more {count - selectedDays.length === 1 ? "day" : "days"}.</Text>
          ) : selectedDays.length > count ? (
            <Text className="mt-2 text-xs font-medium text-accent">Remove {selectedDays.length - count} selected {selectedDays.length - count === 1 ? "day" : "days"} to continue.</Text>
          ) : null}

          {doubleThresholdCollapsible ? (
            <View className="mt-5 rounded-2xl border border-line-strong bg-panel px-4">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: thresholdOptionsExpanded }}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setThresholdOptionsExpanded((expanded) => !expanded);
                }}
                className="min-h-14 flex-row items-center justify-between gap-3"
              >
                <View className="flex-1">
                  <Text className="font-semibold text-ink">Advanced options</Text>
                  <Text className="mt-1 text-xs text-muted">
                    {doubleThresholdMode === "none"
                      ? "Double-threshold off"
                      : `Double-threshold · ${doubleThresholdDays.length} ${doubleThresholdDays.length === 1 ? "day" : "days"}`}
                  </Text>
                </View>
                <Text className="text-lg font-semibold text-accent">{thresholdOptionsExpanded ? "−" : "+"}</Text>
              </Pressable>
              {thresholdOptionsExpanded ? <View className="border-t border-line-strong pb-4">{doubleThresholdControls}</View> : null}
            </View>
          ) : doubleThresholdControls}
        </View>
      ) : null}
    </View>
  );
}
