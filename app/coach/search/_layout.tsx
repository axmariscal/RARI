import { Stack } from "expo-router";

export const unstable_settings = { anchor: "index" };

export default function TabStack() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#FFF7FA" } }} />;
}
