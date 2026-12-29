import { Pressable, Text } from "react-native";

interface Props {
  label: string;
  value: string;
  detail: string;
  tone: "warm" | "cool" | "quiet";
  onPress?: () => void;
}

const TONES = {
  warm: { box: "bg-warm", text: "text-warm-ink" },
  cool: { box: "bg-cool", text: "text-cool-ink" },
  quiet: { box: "border border-line bg-surface", text: "text-ink" }
};

/** One number worth noticing. Sits beside others in a row. */
export function Tile({ label, value, detail, tone, onPress }: Props) {
  const { box, text } = TONES[tone];
  return (
    <Pressable
      accessible
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}: ${value}. ${detail}`}
      onPress={onPress}
      className={`min-h-[116px] flex-1 justify-between rounded-3xl p-4 active:opacity-80 ${box}`}
    >
      <Text className={`text-sm font-semibold ${text}`}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit className={`text-3xl font-bold tracking-tight ${text}`}>{value}</Text>
      <Text numberOfLines={2} className={`text-sm ${text}`}>{detail}</Text>
    </Pressable>
  );
}
