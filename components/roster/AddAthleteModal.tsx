import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}

export function AddAthleteModal({ visible, onClose, onSave }: Props) {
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={close} accessibilityLabel="Close dialog" />
        <View className="rounded-t-[32px] bg-white px-6 pb-10 pt-5 md:mx-auto md:w-full md:max-w-lg md:rounded-[32px] md:p-8">
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-[#E8D8E1] md:hidden" />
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
            placeholderTextColor="#A8929F"
            className="h-14 rounded-2xl border border-[#EBDCE5] bg-[#FFFAFC] px-4 text-base text-ink"
          />
          {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-red-600">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable onPress={close} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable disabled={saving} onPress={() => void save()} className="h-12 flex-1 items-center justify-center rounded-full bg-magenta">
              <Text className="font-semibold text-white">{saving ? "Adding…" : "Add athlete"}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
