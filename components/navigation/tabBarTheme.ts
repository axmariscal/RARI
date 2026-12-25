import { Platform } from "react-native";
import { useTheme } from "@/theme";

// Icons only on phones. The hidden label is still read by screen readers.
// Web has no tab icons, so it keeps the text.
export const hideTabLabels = Platform.OS !== "web";

// iOS 26+ draws its own floating Liquid Glass bar, so backgroundColor only affects
// older iOS and Android. The web version is styled in global.css.
export function useTabBarTheme() {
  const theme = useTheme();
  return {
    tintColor: theme.accent,
    backgroundColor: theme.surface,
    indicatorColor: theme.control,
    iconColor: { default: theme.muted, selected: theme.accent },
    labelStyle: { default: { color: theme.muted }, selected: { color: theme.accent } },
    ...(Platform.OS === "web" ? {} : { minimizeBehavior: "onScrollDown" as const })
  };
}
