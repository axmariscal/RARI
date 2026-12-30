import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme";

interface Props {
  visible: boolean;
  note: string;
  title?: string;
  placeholder?: string;
  /** What the note is about, shown above it. */
  about?: string;
  /** Asks for some text before sending. */
  required?: boolean;
  onClose: () => void;
  onSave: (note: string) => Promise<void>;
}

/** A few words between an athlete and their coach. */
export function NoteModal({ visible, note, title = "Tell your coach", placeholder = "e.g. Legs were heavy, but the last mile felt good", about, required = false, onClose, onSave }: Props) {
  const theme = useTheme();
  const [text, setText] = useState(note);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setText(note);
    setError(null);
    // Only when the sheet opens, so a refresh can't replace what's being typed.
  }, [visible]);

  const save = async () => {
    if (required && !text.trim()) {
      setError("Write a message first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(text.trim());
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
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink">{title}</Text>
        {about ? <Text numberOfLines={3} className="mt-1 text-base leading-6 text-muted">{about}</Text> : null}
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          maxLength={1000}
          multiline
          textAlignVertical="top"
          placeholder={placeholder}
          placeholderTextColor={theme.muted}
          accessibilityLabel={title}
          className="mt-4 min-h-[112px] rounded-2xl border border-line-strong bg-panel p-4 text-base leading-6 text-ink"
        />
        {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
        <View className="mt-5 flex-row gap-3">
          <Pressable disabled={saving} accessibilityRole="button" onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
            <Text className="font-semibold text-ink">Cancel</Text>
          </Pressable>
          <Pressable disabled={saving} accessibilityRole="button" onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
            <Text className="font-semibold text-white">{saving ? "Sending…" : "Send"}</Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}
