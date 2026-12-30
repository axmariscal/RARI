import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useTheme } from "@/theme";

const HOLD_MS = 700;

interface Props {
  label: string;
  /** Shown while the result is saving. */
  busy: boolean;
  onHeld: () => void;
}

/** Has to be held until it fills. Always offer an ordinary button too: not everyone can hold. */
export function HoldButton({ label, busy, onHeld }: Props) {
  const theme = useTheme();
  const filled = useSharedValue(0);
  const [hint, setHint] = useState(false);
  const fill = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));

  const start = () => {
    setHint(false);
    filled.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (finished) => {
      if (finished) scheduleOnRN(onHeld);
    });
  };
  const stop = () => {
    if (filled.value < 1) setHint(true);
    cancelAnimation(filled);
    filled.value = withTiming(0, { duration: 180 });
  };

  return (
    // The button beside this one does the same with a tap, so screen readers skip it.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Pressable disabled={busy} onPressIn={start} onPressOut={stop} className="h-14 items-center justify-center overflow-hidden rounded-full bg-primary">
        <Animated.View style={[styles.fill, { backgroundColor: theme["run-long"] }, fill]} />
        <Text maxFontSizeMultiplier={1.5} className="text-base font-bold text-white" style={styles.label}>{busy ? "Saving…" : hint ? "Keep holding" : label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, bottom: 0 },
  // Holding must not select the words in a browser.
  label: { userSelect: "none" }
});
