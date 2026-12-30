import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme";

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}

export function AddAthleteModal({ visible, onClose, onSave }: Props) {
  const theme = useTheme();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setName("");
    setError(null);
    onClose();
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter an athlete's name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(trimmed);
      close();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to add athlete."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close} closeLabel="Close dialog">
        <View className="px-6 pb-10 pt-5 md:p-8">
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-track md:hidden" />
          <Text className="text-2xl font-bold text-ink">Add an athlete</Text>
          <Text className="mt-2 text-sm leading-5 text-muted">Start building your roster. You can plan their training as soon as they're added.</Text>
          <Text className="mb-2 mt-6 text-sm font-semibold text-ink">Full name</Text>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            onSubmitEditing={() => void save()}
            returnKeyType="done"
            placeholder="e.g. Alex Morgan"
            placeholderTextColor={theme.muted}
            className="min-h-14 rounded-2xl border border-line-strong bg-panel px-4 text-[16px] text-ink"
          />
          {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable accessibilityRole="button" onPress={close} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
              <Text className="font-semibold text-white">{saving ? "Adding…" : "Add athlete"}</Text>
            </Pressable>
          </View>
        </View>
    </BottomSheet>
  );
}
