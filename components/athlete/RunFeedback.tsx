import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { getErrorMessage } from "@/lib/errors";
import { EFFORT_LABELS, getEffortLabel } from "@/lib/workout";
import { useTheme } from "@/theme";
import type { Workout } from "@/types";

export type SaveFeedback = (workoutId: string, effort: number | null, note: string) => Promise<void>;

interface Props {
  workout: Workout;
  onSave: SaveFeedback;
}

/** How a finished run felt, a note for the coach, and what the coach said back. */
export function RunFeedback({ workout, onSave }: Props) {
  const theme = useTheme();
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (effort: number | null, text: string) => {
    setSaving(true);
    setError(null);
    try {
      await onSave(workout.id, effort, text);
      setNote(null);
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="border-t border-line p-4">
      <View className="flex-row items-baseline justify-between">
        <Text className="text-base font-bold text-ink">How did it feel?</Text>
        {workout.effort ? <Text className="text-sm font-semibold text-accent">{getEffortLabel(workout.effort)}</Text> : null}
      </View>
      <View className="mt-3 flex-row gap-2">
        {EFFORT_LABELS.map((label, index) => {
          const value = index + 1;
          const selected = workout.effort === value;
          return (
            <Pressable
              key={label}
              disabled={saving}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: saving }}
              accessibilityLabel={`${value} of 5, ${label}`}
              onPress={() => void save(value, workout.athlete_note)}
              className={`h-12 flex-1 items-center justify-center rounded-xl active:opacity-80 ${selected ? "bg-primary" : "bg-control"}`}
            >
              <Text className={`text-base font-bold ${selected ? "text-white" : "text-ink"}`}>{value}</Text>
            </Pressable>
          );
        })}
      </View>
      <View className="mt-1.5 flex-row justify-between">
        <Text className="text-xs text-muted">Very easy</Text>
        <Text className="text-xs text-muted">All out</Text>
      </View>

      {note !== null ? (
        <View className="mt-4">
          <TextInput
            autoFocus
            value={note}
            onChangeText={setNote}
            maxLength={1000}
            multiline
            textAlignVertical="top"
            placeholder="e.g. Legs were heavy, but the last mile felt good"
            placeholderTextColor={theme.muted}
            accessibilityLabel="Note for your coach"
            className="min-h-[88px] rounded-2xl border border-line-strong bg-panel p-4 text-base leading-6 text-ink"
          />
          <View className="mt-3 flex-row gap-3">
            <Pressable disabled={saving} accessibilityRole="button" onPress={() => setNote(null)} className="h-11 flex-1 items-center justify-center rounded-full border border-line-strong">
              <Text className="text-sm font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable disabled={saving} accessibilityRole="button" onPress={() => void save(workout.effort, note.trim())} className="h-11 flex-1 items-center justify-center rounded-full bg-primary">
              <Text className="text-sm font-semibold text-white">{saving ? "Saving…" : "Save note"}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel={workout.athlete_note ? "Edit your note" : "Add a note for your coach"} onPress={() => setNote(workout.athlete_note)} className="mt-3 min-h-11 justify-center">
          {workout.athlete_note ? <Text className="text-base leading-6 text-ink">“{workout.athlete_note}”</Text> : null}
          <Text className="text-sm font-semibold text-accent">{workout.athlete_note ? "Edit note" : "Add a note for your coach"}</Text>
        </Pressable>
      )}
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}

      {workout.coach_reply ? (
        <View className="mt-3 rounded-2xl bg-accent-soft p-4">
          <Text className="text-sm font-semibold text-accent">Your coach</Text>
          <Text className="mt-1 text-base leading-6 text-ink">{workout.coach_reply}</Text>
        </View>
      ) : null}
    </View>
  );
}
