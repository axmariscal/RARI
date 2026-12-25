import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  visible: boolean;
  athleteName: string;
  onClose: () => void;
  onCreate: () => Promise<string>;
}

export function InviteAthleteModal({ visible, athleteName, onClose, onCreate }: Props) {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setCode(null);
      setError(null);
    }
  }, [visible]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      setCode(await onCreate());
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to create an invite code."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close invite dialog" />
        <View className="rounded-t-[32px] bg-white px-6 pb-10 pt-5 md:mx-auto md:w-full md:max-w-lg md:rounded-[32px] md:p-8">
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-[#E8D8E1] md:hidden" />
          <Text className="text-2xl font-bold text-ink">Invite {athleteName}</Text>
          <Text className="mt-2 text-sm leading-5 text-muted">
            Create a one-time code and share it with {athleteName}. It expires in 7 days and can only be used once.
          </Text>
          {code ? (
            <View className="mt-6 rounded-2xl bg-canvas p-5">
              <Text className="text-xs font-semibold uppercase tracking-wide text-muted">One-time invite code</Text>
              <Text selectable className="mt-3 text-center font-mono text-lg font-bold tracking-widest text-magenta">{code}</Text>
              <Text className="mt-3 text-center text-xs text-muted">{Platform.OS === "web" ? "Select and copy this code to share it." : "Press and hold the code to copy it."}</Text>
            </View>
          ) : null}
          {error ? <Text accessibilityRole="alert" className="mt-4 text-sm text-red-600">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-[#EBDCE5]">
              <Text className="font-semibold text-ink">Done</Text>
            </Pressable>
            <Pressable disabled={busy} onPress={() => void generate()} className="h-12 flex-1 items-center justify-center rounded-full bg-magenta">
              <Text className="font-semibold text-white">{busy ? "Creating…" : code ? "Create new code" : "Create invite code"}</Text>
            </Pressable>
          </View>
          {code ? <Text className="mt-3 text-center text-xs text-muted">Creating a new code invalidates the previous one.</Text> : null}
        </View>
      </View>
    </Modal>
  );
}
