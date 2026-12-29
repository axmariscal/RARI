import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/theme";

const SIZE = 76;
const STROKE = 9;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  /** From 0 to 1. */
  share: number;
  label: string;
  /** Grows from here when it first appears. Still when motion is reduced. */
  from?: number;
}

const clamp = (share: number) => Math.min(1, Math.max(0, share));

export function ProgressRing({ share, label, from = share }: Props) {
  const theme = useTheme();
  const shown = useSharedValue(clamp(from));

  useEffect(() => {
    shown.value = withDelay(150, withTiming(clamp(share), { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [share, shown]);

  const arc = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - shown.value),
    // A rounded end would leave a dot on an empty ring.
    strokeOpacity: shown.value > 0.005 ? 1 : 0
  }));

  return (
    <View style={{ width: SIZE, height: SIZE }} className="items-center justify-center">
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.track} strokeWidth={STROKE} fill="none" />
        <AnimatedCircle animatedProps={arc} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme["run-long"]} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={[LENGTH, LENGTH]} fill="none" />
      </Svg>
      <Text className="text-lg font-bold text-ink">{label}</Text>
    </View>
  );
}
