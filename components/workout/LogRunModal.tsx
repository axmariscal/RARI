import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { getErrorMessage } from "@/lib/errors";
import { formatMiles } from "@/lib/mileage";
import { formatDuration, NO_DETAILS, parseDuration, PLACE_LABELS } from "@/lib/runFacts";
import { useTheme } from "@/theme";
import type { RunDetails, RunPlace, Workout } from "@/types";

interface Props {
  visible: boolean;
  workout: Workout;
  onClose: () => void;
  onSave: (completed: boolean, actualMiles: number | null, details: RunDetails) => Promise<void>;
}

const places = (Object.keys(PLACE_LABELS) as RunPlace[]).map((value) => ({ value, label: PLACE_LABELS[value] }));

/** What an athlete knows about a run, typed in by hand. Every field can stay empty. */
export function LogRunModal({ visible, workout, onClose, onSave }: Props) {
  const theme = useTheme();
  const [miles, setMiles] = useState("");
  const [time, setTime] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [place, setPlace] = useState<RunPlace | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMiles(workout.actual_miles === null ? "" : String(workout.actual_miles));
    setTime(workout.duration_seconds === null ? "" : formatDuration(workout.duration_seconds));
    setHeartRate(workout.heart_rate === null ? "" : String(workout.heart_rate));
    setPlace(workout.place);
    setError(null);
    // Only when the sheet opens, so a refresh can't replace what's being typed.
  }, [visible]);

  const send = async (completed: boolean, actualMiles: number | null, details: RunDetails) => {
    setSaving(true);
    setError(null);
    try {
      await onSave(completed, actualMiles, details);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Your run wasn’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    // Some keyboards type a comma for the decimal point.
    const actualMiles = miles.trim() ? Number(miles.trim().replace(",", ".")) : null;
    if (actualMiles !== null && (!Number.isFinite(actualMiles) || actualMiles < 0)) {
      setError("Enter the distance in miles, such as 5 or 5.2.");
      return;
    }
    const duration = time.trim() ? parseDuration(time) : null;
    if (time.trim() && duration === null) {
      setError("Enter the time like 42:10, or 1:05:30 for longer runs.");
      return;
    }
    const beats = heartRate.trim() ? Number(heartRate.trim()) : null;
    if (beats !== null && (!Number.isInteger(beats) || beats < 30 || beats > 250)) {
      setError("Enter an average heart rate between 30 and 250.");
      return;
    }
    void send(true, actualMiles, { duration_seconds: duration, heart_rate: beats, place });
  };

  const field = "min-h-12 rounded-2xl border border-line-strong bg-panel px-4 text-[16px] text-ink";
  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close run details">
      <ScrollView keyboardShouldPersistTaps="handled" className="grow-0 rounded-t-[32px]" contentContainerClassName="px-6 pb-10 pt-6 md:p-8">
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink">Run details</Text>
        <Text className="mt-1 text-sm leading-5 text-muted">
          Add what you know. No watch needed.{workout.planned_miles !== null ? ` The plan was ${formatMiles(workout.planned_miles)} mi.` : ""}
        </Text>

        <View className="mt-5 flex-row gap-3">
          <View className="flex-1">
            <Text className="mb-2 text-sm font-semibold text-ink">Miles</Text>
            <TextInput value={miles} onChangeText={setMiles} keyboardType="decimal-pad" maxLength={6} placeholder="5.2" placeholderTextColor={theme.muted} accessibilityLabel="Miles" className={field} />
          </View>
          <View className="flex-1">
            <Text className="mb-2 text-sm font-semibold text-ink">Time</Text>
            <TextInput value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={8} placeholder="42:10" placeholderTextColor={theme.muted} accessibilityLabel="Time, in minutes and seconds" className={field} />
          </View>
        </View>

        <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Where</Text>
        {/* Tapping the chosen one again clears it. */}
        <ChoiceChips options={places} value={place} disabled={saving} onChange={(value) => setPlace(value === place ? null : value)} />

        <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Average heart rate, if you know it</Text>
        <TextInput value={heartRate} onChangeText={setHeartRate} keyboardType="number-pad" maxLength={3} placeholder="145" placeholderTextColor={theme.muted} accessibilityLabel="Average heart rate" className={field} />

        {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-danger">{error}</Text> : null}
        <View className="mt-6 flex-row gap-3">
          <Pressable disabled={saving} accessibilityRole="button" onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
            <Text className="font-semibold text-ink">Cancel</Text>
          </Pressable>
          <Pressable disabled={saving} accessibilityRole="button" onPress={save} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
            <Text className="font-semibold text-white">{saving ? "Saving…" : "Save"}</Text>
          </Pressable>
        </View>
        {/* Without a plan the row only exists as a completed run, so it can't be un-completed. */}
        {workout.completed_at && workout.planned_miles !== null ? (
          <Pressable disabled={saving} accessibilityRole="button" onPress={() => void send(false, null, NO_DETAILS)} className="mt-3 h-11 items-center justify-center">
            <Text className="text-sm font-semibold text-danger">I didn’t do this run</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
