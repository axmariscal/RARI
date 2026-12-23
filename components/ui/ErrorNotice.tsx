import { Text } from "react-native";

export function ErrorNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{message}</Text>;
}
