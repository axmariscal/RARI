import { useState, type ReactElement, type ReactNode } from "react";
import { Image, Platform, RefreshControl, Text, View, type RefreshControlProps } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme";

// On web the tab bar floats over the bottom of the page. iOS adds this space itself.
export const WEB_TAB_BAR_SPACE = 104;

const BAR_HEIGHT = 48;
const LOGO_HEIGHT = 44;
const BAR = { position: "absolute", left: 0, right: 0, top: 0, height: BAR_HEIGHT } as const;
const FILL = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } as const;

interface Props {
  /** Shows the small logo above the title. It scrolls away with the page. Home screens only. */
  logo?: boolean;
  title: string;
  subtitle?: string;
  /** A back button, for a page opened from another one. */
  leading?: ReactNode;
  /** Stays in the top corner while the page scrolls. */
  trailing?: ReactNode;
  /** Extra row below the title, such as a search field. */
  toolbar?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  onRefresh?: () => Promise<void>;
}

export function usePullToRefresh(onRefresh?: () => Promise<void>): ReactElement<RefreshControlProps> | undefined {
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  if (!onRefresh) return undefined;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };
  return <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.accent} />;
}

/** Keeps the page clear of the clock and camera. */
export function TopInset() {
  const insets = useSafeAreaInsets();
  return <View style={{ height: insets.top + (Platform.OS === "web" ? 8 : 0) }} />;
}

/** Compact bar for pages opened from another one. */
export function PageBar({ title, leading, trailing }: { title: string; leading: ReactNode; trailing?: ReactNode }) {
  return (
    <View className="mx-auto w-full max-w-2xl flex-row items-center gap-3 px-5" style={{ height: BAR_HEIGHT }}>
      <View className="flex-1 items-start">{leading}</View>
      <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.3} className="max-w-[45%] text-base font-bold text-ink">{title}</Text>
      <View className="flex-1 items-end">{trailing}</View>
    </View>
  );
}

/** A large title that scrolls away with the page and leaves a small one in its place. */
export function Screen({ logo = false, title, subtitle, leading, trailing, toolbar, children, wide = false, onRefresh }: Props) {
  const refreshControl = usePullToRefresh(onRefresh);
  const column = `mx-auto w-full ${wide ? "max-w-5xl" : "max-w-2xl"}`;
  // The bar waits until the logo has scrolled out of sight.
  const offset = logo ? LOGO_HEIGHT : 0;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [offset + 2, offset + 14], [0, 1], "clamp") }));
  const smallTitle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [offset + 30, offset + 44], [0, 1], "clamp") }));

  return (
    <View className="flex-1 bg-canvas">
      <TopInset />
      <View className="flex-1">
        <Animated.ScrollView
          style={{ flex: 1 }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          // Lets iOS add room for the native tab bar.
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshControl}
        >
          <View className="px-5" style={{ paddingBottom: Platform.OS === "web" ? WEB_TAB_BAR_SPACE : 32 }}>
            <View className={column}>
              {leading ? <View style={{ height: BAR_HEIGHT }} /> : null}
              {logo ? (
                <View className="justify-center" style={{ height: LOGO_HEIGHT }}>
                  <Image accessible accessibilityRole="image" accessibilityLabel="Mari" source={require("../../assets/logo/mari-word.png")} resizeMode="contain" style={{ width: 96, height: 25 }} />
                </View>
              ) : null}
              <View className={`justify-center ${trailing ? "pr-24" : ""}`} style={{ minHeight: BAR_HEIGHT }}>
                <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit className="text-[32px] font-bold leading-[40px] tracking-tight text-ink">{title}</Text>
              </View>
              {subtitle ? <Text numberOfLines={2} className="text-base text-muted">{subtitle}</Text> : null}
              {toolbar ? <View className="mt-3">{toolbar}</View> : null}
              <View className="pt-4">{children}</View>
            </View>
          </View>
        </Animated.ScrollView>

        <View style={BAR} pointerEvents="box-none">
          <Animated.View style={[FILL, bar]} pointerEvents="none">
            <View className="flex-1 border-b border-line bg-canvas" />
          </Animated.View>
          <View className="flex-1 px-5" pointerEvents="box-none">
            <View className={`${column} flex-1 items-center justify-center`} pointerEvents="box-none">
              {/* Repeats the large title, so screen readers skip it. */}
              <Animated.View style={smallTitle} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Text numberOfLines={1} className="text-base font-bold text-ink">{title}</Text>
              </Animated.View>
              {leading ? <View className="absolute bottom-0 left-0 top-0 justify-center">{leading}</View> : null}
              {trailing ? <View className="absolute bottom-0 right-0 top-0 justify-center">{trailing}</View> : null}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
