import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme";
import type { ReportKind } from "@/types";

const kinds: { value: ReportKind; label: string }[] = [
  { value: "injury", label: "I’m hurt" },
  { value: "illness", label: "I’m sick" },
  { value: "away", label: "I’m away" }
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onSend: (kind: ReportKind, note: string) => Promise<void>;
}

export function ReportModal({ visible, onClose, onSend }: Props) {
  const theme = useTheme();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setKind(null);
    setNote("");
    setError(null);
  }, [visible]);

  const send = async () => {
    if (!kind) {
      setError("Choose what’s going on.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSend(kind, note.trim());
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t sent. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close">
      <View className="px-6 pb-10 pt-6 md:p-8">
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink">Tell your coach</Text>
        <Text className="mb-5 mt-1 text-sm leading-5 text-muted">Only your coach sees this. It isn’t medical advice, so get help for anything serious.</Text>
        <ChoiceChips options={kinds} value={kind} disabled={saving} onChange={(value) => { setKind(value); setError(null); }} />
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={1000}
          multiline
          textAlignVertical="top"
          placeholder={kind === "away" ? "e.g. Traveling until Sunday" : "What should they know? (optional)"}
          placeholderTextColor={theme.muted}
          accessibilityLabel="Details for your coach"
          className="mt-4 min-h-[96px] rounded-2xl border border-line-strong bg-panel p-4 text-base leading-6 text-ink"
        />
        {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
        <View className="mt-6 flex-row gap-3">
          <Pressable disabled={saving} accessibilityRole="button" onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
            <Text className="font-semibold text-ink">Cancel</Text>
          </Pressable>
          <Pressable disabled={saving} accessibilityRole="button" onPress={() => void send()} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
            <Text className="font-semibold text-white">{saving ? "Sending…" : "Send"}</Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}
