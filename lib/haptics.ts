import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const isPhone = Platform.OS !== "web";
// A phone without haptics isn't a problem worth telling anyone about.
const ignore = () => undefined;

/** A light tick, for moving a card. */
export function tick(): void {
  if (isPhone) void Haptics.selectionAsync().catch(ignore);
}

/** A stronger double tap, for finishing something. */
export function celebrate(): void {
  if (isPhone) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
}
