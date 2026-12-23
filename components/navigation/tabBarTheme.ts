import { Platform } from "react-native";

// Icons only on phones. The hidden label is still read by screen readers.
// Web has no tab icons, so it keeps the text.
export const hideTabLabels = Platform.OS !== "web";

// iOS 26+ draws its own floating Liquid Glass bar, so backgroundColor only affects
// older iOS and Android. The web version is styled in global.css.
export const tabBarTheme = {
  tintColor: "#701A50",
  backgroundColor: "#FFFFFF",
  indicatorColor: "#F4E8EF",
  iconColor: { default: "#806D78", selected: "#701A50" },
  labelStyle: { default: { color: "#806D78" }, selected: { color: "#701A50" } },
  ...(Platform.OS === "web" ? {} : { minimizeBehavior: "onScrollDown" as const })
};
