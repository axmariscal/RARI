import { Pressable, Text } from "react-native";
import { GlassSurface } from "@/components/ui/GlassSurface";

interface Props {
  label: string;
  /** Read by screen readers. Required because labels are often symbols. */
  accessibilityLabel: string;
  symbol?: boolean;
  onPress: () => void;
}

/** Button for the top corners of a page. */
export function HeaderButton({ label, accessibilityLabel, symbol = false, onPress }: Props) {
  return (
    <GlassSurface style={{ borderRadius: 22 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className={`h-11 min-w-11 items-center justify-center ${symbol ? "" : "px-4"}`}
      >
        <Text numberOfLines={1} maxFontSizeMultiplier={symbol ? 1.1 : 1.2} className={symbol ? "text-2xl text-accent" : "text-sm font-semibold text-accent"}>{label}</Text>
      </Pressable>
    </GlassSurface>
  );
}
