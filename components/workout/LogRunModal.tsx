import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import type { Workout } from "@/types";
import { formatMiles } from "@/lib/mileage";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  visible: boolean;
  workout: Workout;
  onClose: () => void;
  onSave: (completed: boolean, actualMiles: number | null) => Promise<void>;
}

export function LogRunModal({ visible, workout, onClose, onSave }: Props) {
  const [miles, setMiles] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setMiles(workout.actual_miles === null ? "" : String(workout.actual_miles));
      setError(null);
    }
  }, [visible, workout]);

  const save = async () => {
    const trimmedMiles = miles.trim();
    const actualMiles = trimmedMiles === "" ? null : Number(trimmedMiles);
    if (actualMiles !== null && (!Number.isFinite(actualMiles) || actualMiles < 0)) {
      setError("Enter actual mileage of zero or more, or leave it blank.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(true, actualMiles);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to save this run."));
    } finally {
      setSaving(false);
    }
  };

  const undoCompletion = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(false, null);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to update this run."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close run log" />
        <View className="rounded-t-[32px] bg-white px-6 pb-10 pt-6 md:mx-auto md:w-full md:max-w-xl md:rounded-[32px] md:p-8">
          <Text className="text-2xl font-bold text-ink">{workout.completed_at ? "Update run log" : "Log completed run"}</Text>
          <Text className="mt-1 text-sm text-muted">
            {workout.planned_miles !== null ? `${formatMiles(workout.planned_miles)} mi planned · ` : ""}
            Actual mileage is optional and won’t change your coach’s plan.
          </Text>

          <Text className="mb-2 mt-7 text-sm font-semibold text-ink">Actual miles (optional)</Text>
          <View className="flex-row items-center rounded-2xl border border-[#EBDCE5] bg-[#FFFAFC] px-4">
            <TextInput
              value={miles}
              onChangeText={setMiles}
              keyboardType="decimal-pad"
              placeholder="Leave blank if unknown"
              className="h-14 flex-1 text-lg text-ink"
              accessibilityLabel="Actual miles"
            />
            <Text className="font-semibold text-muted">mi</Text>
          </View>
          {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-red-600">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable disabled={saving} onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable disabled={saving} onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-magenta">
              <Text className="font-semibold text-white">{saving ? "Saving…" : workout.completed_at ? "Save" : "Mark complete"}</Text>
            </Pressable>
          </View>
          {workout.completed_at && workout.planned_miles !== null ? (
            <Pressable disabled={saving} onPress={() => void undoCompletion()} className="mt-4 items-center py-2">
              <Text className="text-sm font-semibold text-red-700">{saving ? "Updating…" : "Mark as not complete"}</Text>
            </Pressable>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
