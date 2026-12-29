import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { TimePicker } from "@/components/ui/TimePicker";
import { getErrorMessage } from "@/lib/errors";
import { addDays, fromISODate } from "@/lib/mileage";
import { describeSettings, getDeviceTimeZone } from "@/lib/release";
import type { CoachSettings, ReleaseMode, ReleasePreview } from "@/types";

const modes: { value: ReleaseMode; label: string }[] = [
  { value: "immediate", label: "Right away" },
  { value: "weekly", label: "Weekly" },
  { value: "night_before", label: "Night before" },
  { value: "day_of", label: "On the day" },
  { value: "manual", label: "When I release them" }
];

const previews: { value: ReleasePreview; label: string }[] = [
  { value: "type", label: "Run or cross-training" },
  { value: "exists", label: "That something’s planned" },
  { value: "nothing", label: "Nothing" }
];

const weekdays = Array.from({ length: 7 }, (_, value) => ({
  value,
  label: fromISODate(addDays("2024-01-01", value)).toLocaleDateString(undefined, { weekday: "short" })
}));

interface Props {
  visible: boolean;
  settings: CoachSettings;
  onClose: () => void;
  onSave: (settings: CoachSettings) => Promise<void>;
}

export function ReleaseSettingsModal({ visible, settings, onClose, onSave }: Props) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deviceZone = getDeviceTimeZone();

  useEffect(() => {
    if (!visible) return;
    setDraft(settings);
    setError(null);
    // Only when the sheet opens, so a refresh can't undo what the coach is choosing.
  }, [visible]);

  const change = (next: Partial<CoachSettings>) => setDraft((current) => ({ ...current, ...next }));
  const timed = draft.release_mode !== "immediate" && draft.release_mode !== "manual";

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Your settings weren’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close">
      <ScrollView className="grow-0 rounded-t-[32px]" contentContainerClassName="px-6 pb-4 pt-6 md:px-8">
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink">When athletes see workouts</Text>
        <Text className="mb-5 mt-1 text-sm leading-5 text-muted">Applies to everyone. You can choose differently for any workout. Rest days always show.</Text>
        <ChoiceChips options={modes} value={draft.release_mode} onChange={(release_mode) => change({ release_mode })} />

        {draft.release_mode === "weekly" ? (
          <>
            <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Day, for the week ahead</Text>
            <ChoiceChips options={weekdays} value={draft.release_weekday} onChange={(release_weekday) => change({ release_weekday })} />
          </>
        ) : null}
        {timed ? (
          <>
            <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Time</Text>
            <TimePicker label="Release at" value={draft.release_time} onChange={(release_time) => change({ release_time })} />
            <View className="mt-3 flex-row flex-wrap items-center">
              <Text className="text-sm text-muted">Times are in {draft.time_zone.replaceAll("_", " ")}. </Text>
              {draft.time_zone !== deviceZone ? (
                <Pressable accessibilityRole="button" onPress={() => change({ time_zone: deviceZone })} className="min-h-11 justify-center">
                  <Text className="text-sm font-semibold text-accent">Use {deviceZone.replaceAll("_", " ")}</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        ) : null}
        {draft.release_mode !== "immediate" ? (
          <>
            <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Until then, athletes see</Text>
            <ChoiceChips options={previews} value={draft.release_preview} onChange={(release_preview) => change({ release_preview })} />
            <Text className="mt-5 text-sm leading-5 text-muted">
              {`${describeSettings(draft)}. Miles and notes stay hidden until then.`}
            </Text>
          </>
        ) : null}
      </ScrollView>
      <View className="border-t border-line px-6 pb-8 pt-4 md:px-8">
        {error ? <Text accessibilityRole="alert" className="mb-3 text-sm text-danger">{error}</Text> : null}
        <View className="flex-row gap-3">
          <Pressable disabled={saving} accessibilityRole="button" onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
            <Text className="font-semibold text-ink">Cancel</Text>
          </Pressable>
          <Pressable disabled={saving} accessibilityRole="button" onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
            <Text className="font-semibold text-white">{saving ? "Saving…" : "Save"}</Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}
