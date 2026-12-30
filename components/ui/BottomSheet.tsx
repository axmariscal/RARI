import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Read by screen readers for the area outside the sheet. */
  closeLabel: string;
  /** Takes the full available height, for sheets with their own scrolling and footer. */
  fill?: boolean;
  /** iOS only. Called once the sheet is gone, when it's safe to open another. */
  onDismiss?: () => void;
  children: ReactNode;
}

/**
 * Sheet that rises from the bottom on phones and sits in the center on wide screens.
 *
 * The iOS keyboard has rounded top corners, so on iPhone the sheet reaches slightly
 * behind it. Otherwise the dimmed background shows through the corners. Don't use a
 * separate off-screen view for this: it hides the whole sheet from VoiceOver.
 */
export function BottomSheet({ visible, onClose, closeLabel, fill = false, onDismiss, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={onDismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/40 md:justify-center md:px-6" style={{ paddingTop: insets.top + 8 }}>
        <Pressable accessibilityRole="button" className="absolute inset-0" onPress={onClose} accessibilityLabel={closeLabel} />
        <View className={`shrink rounded-t-[32px] bg-surface md:mx-auto md:max-h-[92%] md:w-full md:max-w-xl md:rounded-[32px] ${Platform.OS === "ios" ? "-mb-10 pb-10 md:mb-0 md:pb-0" : ""} ${fill ? "flex-1" : ""}`}>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
