import { Modal, Pressable, Text, View } from "react-native";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import type { Athlete } from "@/types";

interface Props {
  visible: boolean;
  athlete: Athlete;
  uploading: boolean;
  error: string | null;
  onClose: () => void;
  onChoosePhoto: () => void;
  onOpenCoachWorkspace?: () => void;
  onSignOut: () => void;
}

export function AccountSheet({ visible, athlete, uploading, error, onClose, onChoosePhoto, onOpenCoachWorkspace, onSignOut }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40 md:justify-center md:px-6">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close account" />
        <View className="rounded-t-[32px] bg-white px-6 pb-10 pt-6 md:mx-auto md:w-full md:max-w-md md:rounded-[32px] md:p-8">
          <View className="flex-row items-center gap-4">
            <AthleteAvatar athlete={athlete} className="h-16 w-16" textClassName="text-xl" />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} accessibilityRole="header" className="text-2xl font-bold text-ink">{athlete.name}</Text>
              <Pressable disabled={uploading} accessibilityRole="button" onPress={onChoosePhoto} className="h-11 justify-center self-start">
                <Text className="text-sm font-semibold text-magenta">
                  {uploading ? "Saving photo…" : athlete.avatar_url ? "Change profile photo" : "Add a profile photo"}
                </Text>
              </Pressable>
            </View>
          </View>
          {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-700">{error}</Text> : null}
          <View className="mt-6 gap-3">
            {onOpenCoachWorkspace ? (
              <Pressable accessibilityRole="button" onPress={onOpenCoachWorkspace} className="h-12 items-center justify-center rounded-full border border-[#EBDCE5]">
                <Text className="font-semibold text-magenta">Switch to coach workspace</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onSignOut} className="h-12 items-center justify-center rounded-full border border-[#EBDCE5]">
              <Text className="font-semibold text-ink">Sign out</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onClose} className="h-12 items-center justify-center">
              <Text className="font-semibold text-muted">Close</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
