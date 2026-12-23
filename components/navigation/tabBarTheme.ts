import { Platform } from "react-native";

// iOS 26+ draws its own Liquid Glass background, so backgroundColor only affects older iOS, Android and web.
export const tabBarTheme = {
  tintColor: "#701A50",
  backgroundColor: "#FFFFFF",
  indicatorColor: "#F4E8EF",
  iconColor: { default: "#806D78", selected: "#701A50" },
  labelStyle: { default: { color: "#806D78" }, selected: { color: "#701A50" } },
  ...(Platform.OS === "web" ? {} : { minimizeBehavior: "never" as const })
};
