import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getErrorMessage } from "@/lib/errors";
import { DEFAULT_REPLIES, getReplies, MOOD_LABELS } from "@/lib/replies";
import { useTheme } from "@/theme";
import type { QuickReplies, ReplyMood } from "@/types";

const MOODS = Object.keys(MOOD_LABELS) as ReplyMood[];
const DIRECTIONS = ["Swipe up", "Swipe across", "Swipe down"];

interface Props {
  visible: boolean;
  replies: QuickReplies | null;
  onClose: () => void;
  onSave: (replies: QuickReplies) => Promise<void>;
}

/** The replies a coach can send with a swipe, in their own words. */
export function QuickRepliesModal({ visible, replies, onClose, onSave }: Props) {
  const theme = useTheme();
  const [draft, setDraft] = useState<QuickReplies>(DEFAULT_REPLIES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setDraft({ good: getReplies("good", replies), hard: getReplies("hard", replies), concern: getReplies("concern", replies), missed: getReplies("missed", replies) });
    setError(null);
    // Only when the sheet opens, so a refresh can't replace what's being typed.
  }, [visible]);

  const change = (mood: ReplyMood, index: number, text: string) => setDraft((current) => ({
    ...current,
    [mood]: current[mood].map((reply, position) => position === index ? text : reply)
  }));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Your replies weren’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close" fill>
      <ScrollView keyboardShouldPersistTaps="handled" className="flex-1 rounded-t-[32px]" contentContainerClassName="px-6 pb-6 pt-6 md:px-8">
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink">Swipe replies</Text>
        <Text className="mt-1 text-sm leading-5 text-muted">Write them the way you talk. Leave one empty to use ours.</Text>
        {MOODS.map((mood) => (
          <View key={mood} className="mt-6">
            <Text className="text-base font-bold text-ink">{MOOD_LABELS[mood].title}</Text>
            <Text className="mt-0.5 text-sm text-muted">{MOOD_LABELS[mood].detail}</Text>
            {DIRECTIONS.map((direction, index) => (
              <View key={direction} className="mt-2 flex-row items-center rounded-2xl border border-line-strong bg-panel pl-4">
                <Text className="w-28 text-sm text-muted">{direction}</Text>
                <TextInput
                  value={draft[mood][index]}
                  onChangeText={(text) => change(mood, index, text)}
                  maxLength={40}
                  placeholder={DEFAULT_REPLIES[mood][index]}
                  placeholderTextColor={theme.muted}
                  accessibilityLabel={`${MOOD_LABELS[mood].title}, ${direction}`}
                  className="min-h-12 min-w-0 flex-1 pr-4 text-[16px] text-ink"
                />
              </View>
            ))}
          </View>
        ))}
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
