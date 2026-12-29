import { useEffect } from "react";
import { Text } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useTheme } from "@/theme";

/** The tick on a finished run. Springs in when the run has just been completed; still when motion is reduced. */
export function FinishMark({ animate }: { animate: boolean }) {
  const theme = useTheme();
  const ring = useSharedValue(animate ? 0 : 1);
  const tick = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    ring.value = withTiming(1, { duration: 350, easing: Easing.out(Easing.cubic) });
    tick.value = withDelay(180, withSpring(1, { damping: 9, stiffness: 160 }));
  }, [animate, ring, tick]);

  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value, transform: [{ scale: 0.6 + ring.value * 0.4 }] }));
  const tickStyle = useAnimatedStyle(() => ({ transform: [{ scale: tick.value }] }));

  return (
    <Animated.View style={[{ width: 64, height: 64, borderRadius: 32, borderWidth: 5, borderColor: theme["run-long"], alignItems: "center", justifyContent: "center" }, ringStyle]}>
      <Animated.View style={tickStyle}><Text className="text-3xl font-bold text-accent">✓</Text></Animated.View>
    </Animated.View>
  );
}
