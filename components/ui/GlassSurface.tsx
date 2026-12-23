import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";

interface Props {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

const supportsGlass = Platform.OS === "ios" && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let active = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

/**
 * Liquid Glass on iOS 26+, and a solid lighter plum everywhere else or when
 * Reduce Transparency is on. Made for controls on the plum title bar. Use it for controls, not content. Avoid opacity
 * below 1 on this view or its parents: the glass stops rendering.
 */
export function GlassSurface({ style, children }: Props) {
  const reduceTransparency = useReduceTransparency();

  if (supportsGlass && !reduceTransparency) {
    return <GlassView glassEffectStyle="regular" colorScheme="dark" isInteractive style={style}>{children}</GlassView>;
  }
  return <View style={[styles.solid, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  solid: {
    backgroundColor: "#873F6C",
    borderColor: "#A3678C",
    borderWidth: 1
  }
});
