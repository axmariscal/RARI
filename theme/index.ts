import { useColorScheme } from "react-native";
import colors from "@/theme/colors.json";

export type Theme = typeof colors.light;

/**
 * The current colours, for native props that can't take a class name, such as
 * `tintColor`. Everywhere else, use classes like `bg-surface` and `text-ink`.
 */
export function useTheme(): Theme {
  return useColorScheme() === "dark" ? colors.dark : colors.light;
}
