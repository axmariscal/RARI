import { useEffect } from "react";
import { Image } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from "react-native-reanimated";

/** The Mari M, running in from the left once there's nothing left to answer. Still when motion is reduced. */
export function CaughtUpMark() {
  const arrived = useSharedValue(0);
  useEffect(() => {
    arrived.value = withDelay(150, withSpring(1, { damping: 13, stiffness: 140 }));
  }, [arrived]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, arrived.value * 1.5)), transform: [{ translateX: (arrived.value - 1) * 72 }] }));
  return (
    <Animated.View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={require("../../assets/logo/m-pink.png")} resizeMode="contain" style={{ width: 88, height: 67 }} />
    </Animated.View>
  );
}
