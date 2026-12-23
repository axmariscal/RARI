import { Pressable, Text } from "react-native";

interface Props {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}

export function PrimaryButton({ label, disabled = false, onPress }: Props) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      className={`h-14 items-center justify-center rounded-full bg-magenta px-6 active:opacity-80 ${disabled ? "opacity-60" : ""}`}
    >
      <Text className="text-base font-semibold text-white">{label}</Text>
    </Pressable>
  );
}
