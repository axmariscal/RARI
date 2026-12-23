import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";

type GlassTone = "light" | "dark" | "brand";

interface Props {
  tone?: GlassTone;
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

const supportsGlass = Platform.OS === "ios" && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

const glassTint: Record<GlassTone, string | undefined> = {
  light: "rgba(255, 247, 250, 0.55)",
  dark: undefined,
  brand: "#701A50"
};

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
 * Liquid Glass on iOS 26+, blurred translucency on web, and near-solid surfaces
 * on other devices (blur is unavailable there) or when Reduce Transparency is on. Use it for floating controls, not content.
 * Avoid opacity below 1 on this view or its parents: the glass stops rendering.
 */
export function GlassSurface({ tone = "light", interactive = false, style, children }: Props) {
  const reduceTransparency = useReduceTransparency();

  if (supportsGlass && !reduceTransparency) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={tone === "light" ? "light" : "dark"}
        tintColor={glassTint[tone]}
        isInteractive={interactive}
        style={style}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[styles.base, reduceTransparency ? opaque[tone] : translucent[tone], webBlur, style]}>
      {children}
    </View>
  );
}

const webBlur = Platform.OS === "web"
  ? ({ backdropFilter: "blur(20px) saturate(170%)" } as unknown as ViewStyle)
  : undefined;

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    shadowColor: "#2B1424",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }
  }
});

const translucent = StyleSheet.create({
  light: { backgroundColor: Platform.OS === "web" ? "rgba(255, 250, 252, 0.72)" : "#FFFAFC", borderColor: "rgba(255, 255, 255, 0.9)" },
  dark: { backgroundColor: "rgba(255, 255, 255, 0.16)", borderColor: "rgba(255, 255, 255, 0.24)", shadowOpacity: 0 },
  brand: { backgroundColor: Platform.OS === "web" ? "rgba(112, 26, 80, 0.88)" : "#701A50", borderColor: "rgba(255, 255, 255, 0.28)" }
});

const opaque = StyleSheet.create({
  light: { backgroundColor: "#FFFFFF", borderColor: "#EBDCE5" },
  dark: { backgroundColor: "#4A1739", borderColor: "#8A5674" },
  brand: { backgroundColor: "#701A50", borderColor: "#701A50" }
});
