import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { Workout } from "@/types";

interface Props {
  visible: boolean;
  dateLabel: string;
  workout?: Workout;
  onClose: () => void;
  onSave: (miles: number, notes: string) => Promise<void>;
}

export function EditWorkoutModal({ visible, dateLabel, workout, onClose, onSave }: Props) {
  const [miles, setMiles] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setMiles(String(workout?.planned_miles ?? 0));
      setNotes(workout?.notes ?? "");
      setError(null);
    }
  }, [visible, workout]);

  const save = async () => {
    const parsedMiles = Number(miles);
    if (miles.trim() === "" || !Number.isFinite(parsedMiles) || parsedMiles < 0) {
      setError("Enter a mileage value of zero or more.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(parsedMiles, notes.trim());
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save this workout.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close workout editor" />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="max-h-[92%] rounded-t-[32px] bg-white md:mx-auto md:w-full md:max-w-xl md:rounded-[32px]"
          contentContainerClassName="px-6 pb-10 pt-5 md:p-8"
        >
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-[#E8D8E1] md:hidden" />
          <Text className="text-2xl font-bold text-ink">Plan a workout</Text>
          <Text className="mt-1 text-sm text-muted">{dateLabel}</Text>

          <Text className="mb-2 mt-7 text-sm font-semibold text-ink">Planned miles</Text>
          <View className="flex-row items-center rounded-2xl border border-[#EBDCE5] bg-[#FFFAFC] px-4">
            <TextInput
              value={miles}
              onChangeText={setMiles}
              keyboardType="decimal-pad"
              placeholder="0"
              className="h-14 flex-1 text-lg text-ink"
              accessibilityLabel="Planned miles"
            />
            <Text className="font-semibold text-muted">mi</Text>
          </View>

          <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Workout notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            textAlignVertical="top"
            placeholder="Add coaching cues, route ideas, or anything else to remember…"
            placeholderTextColor="#A8929F"
            className="min-h-[150px] rounded-2xl border border-[#EBDCE5] bg-[#FFFAFC] p-4 text-base leading-6 text-ink"
            accessibilityLabel="Workout notes"
          />
          {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-red-600">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable disabled={saving} onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable disabled={saving} onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-magenta">
              <Text className="font-semibold text-white">{saving ? "Saving…" : "Save workout"}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
