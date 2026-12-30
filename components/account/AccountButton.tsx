import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

interface Props {
  /** The person's photo. Without one, a plain outline is shown. */
  avatar?: ReactNode;
  onPress: () => void;
}

/** Opens the account from the corner of Home. */
export function AccountButton({ avatar, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Your account" hitSlop={4} onPress={onPress} className="active:opacity-70">
      {avatar ?? (
        <View className="h-11 w-11 items-center rounded-full bg-accent-soft pt-2">
          <View className="h-3 w-3 rounded-full bg-accent" />
          <View className="mt-0.5 h-3 w-6 rounded-t-full bg-accent" />
        </View>
      )}
    </Pressable>
  );
}
