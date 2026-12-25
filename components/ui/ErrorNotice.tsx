import { Text } from "react-native";

export function ErrorNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" className="mb-3 rounded-2xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">{message}</Text>;
}
