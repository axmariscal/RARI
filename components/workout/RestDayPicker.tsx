import { useState } from "react";
import { Pressable, Text, View } from "react-native";

interface Props {
  enabled: boolean;
  selectedDays: number[];
  unavailableDays: number[];
  onEnabledChange: (enabled: boolean) => void;
  onSelectedDaysChange: (days: number[]) => void;
}

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function RestDayPicker({
  enabled,
  selectedDays,
  unavailableDays,
  onEnabledChange,
  onSelectedDaysChange
}: Props) {
  const [pendingDays, setPendingDays] = useState<number[] | null>(null);
  const [confirmedMoreThanTwo, setConfirmedMoreThanTwo] = useState(false);

  const toggleDay = (day: number) => {
    const selected = selectedDays.includes(day);
    if (selected) {
      const nextDays = selectedDays.filter((selectedDay) => selectedDay !== day);
      onSelectedDaysChange(nextDays);
      if (nextDays.length <= 2) setConfirmedMoreThanTwo(false);
      setPendingDays(null);
      return;
    }

    const nextDays = [...selectedDays, day].sort((a, b) => a - b);
    if (unavailableDays.includes(day) && nextDays.length < 7) return;
    if (selectedDays.length === 2 && !confirmedMoreThanTwo) {
      setPendingDays(nextDays);
      return;
    }
    onSelectedDaysChange(nextDays);
  };

  return (
    <View className="mt-6">
      <View className="flex-row items-center justify-between gap-4">
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold text-ink">Rest days</Text>
          <Text className="mt-1 text-xs leading-5 text-muted">
            {enabled ? "Choose specific days to keep free." : "Rest days are assigned automatically."}
          </Text>
        </View>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Choose rest days manually"
          accessibilityState={{ checked: enabled }}
          onPress={() => {
            setPendingDays(null);
            const nextEnabled = !enabled;
            if (!nextEnabled) {
              onSelectedDaysChange([]);
              setConfirmedMoreThanTwo(false);
            }
            onEnabledChange(nextEnabled);
          }}
          className={`h-8 w-14 justify-center rounded-full p-1 ${enabled ? "items-end bg-primary" : "items-start bg-track"}`}
        >
          <View className="h-6 w-6 rounded-full bg-white" />
        </Pressable>
        <Text className={`w-8 text-right text-xs font-semibold ${enabled ? "text-accent" : "text-muted"}`}>
          {enabled ? "On" : "Off"}
        </Text>
      </View>

      {enabled ? (
        <View className="mt-4">
          <Text className="mb-3 text-xs leading-5 text-muted">
            Choose any number of days. Workout and long-run days are unavailable unless you select all seven for a full rest week.
          </Text>
          <View className="flex-row gap-1.5">
            {weekdays.map((day, index) => {
              const selected = selectedDays.includes(index);
              const unavailable = unavailableDays.includes(index) && !selected && selectedDays.length < 6;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={day}
                  accessibilityState={{ selected, disabled: unavailable || pendingDays !== null }}
                  disabled={unavailable || pendingDays !== null}
                  onPress={() => toggleDay(index)}
                  className={`min-w-0 flex-1 items-center rounded-xl border py-3 ${selected ? "border-accent bg-accent-soft" : unavailable ? "border-line bg-control" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-[10px] font-semibold ${selected ? "text-accent" : unavailable ? "text-faint" : "text-ink"}`}>
                    {day.slice(0, 3)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {unavailableDays.length > 0 && selectedDays.length < 7 ? (
            <Text className="mt-2 text-xs leading-5 text-muted">Change workout or long-run days first to make those days rest days.</Text>
          ) : null}
          {selectedDays.length === 7 ? (
            <Text className="mt-2 text-xs font-medium text-accent">Full rest week · 0 miles</Text>
          ) : null}
          {pendingDays ? (
            <View accessibilityLiveRegion="polite" className="mt-4 rounded-2xl border border-line-strong bg-panel p-4">
              <Text className="text-sm font-semibold text-ink">
                More than two rest days can limit available training days and affect the plan. Continue with {pendingDays.length} rest days?
              </Text>
              <View className="mt-3 flex-row gap-2">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPendingDays(null)}
                  className="h-10 flex-1 items-center justify-center rounded-full border border-line-strong bg-surface"
                >
                  <Text className="text-sm font-semibold text-ink">Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onSelectedDaysChange(pendingDays);
                    setConfirmedMoreThanTwo(true);
                    setPendingDays(null);
                  }}
                  className="h-10 flex-1 items-center justify-center rounded-full bg-primary"
                >
                  <Text className="text-sm font-semibold text-white">Continue</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
