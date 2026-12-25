import { useState, type ReactNode } from "react";
import { Platform, RefreshControl, ScrollView, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme";

// On web the tab bar floats over the bottom of the page. iOS adds this space itself.
const WEB_TAB_BAR_SPACE = 104;

interface Props {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Extra row below the plum bar, such as a search field or view switcher. */
  toolbar?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  onRefresh?: () => Promise<void>;
}

/** Solid plum title bar with scrolling content below it. */
export function Screen({ title, subtitle, leading, trailing, toolbar, children, wide = false, onRefresh }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const column = `mx-auto w-full ${wide ? "max-w-5xl" : "max-w-2xl"}`;

  const refresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="light" />
      <View className="bg-header px-5 pb-3" style={{ paddingTop: insets.top + (Platform.OS === "web" ? 12 : 4) }}>
        <View className={column}>
          <View className="min-h-11 flex-row items-center gap-3">
            {leading}
            <View className="min-w-0 flex-1">
              <Text accessibilityRole="header" numberOfLines={1} className={`font-bold tracking-tight text-white ${leading ? "text-lg" : "text-2xl"}`}>{title}</Text>
              {subtitle ? <Text numberOfLines={1} className="mt-0.5 text-sm text-white/80">{subtitle}</Text> : null}
            </View>
            {trailing}
          </View>
        </View>
      </View>
      {toolbar ? <View className="px-5 pb-1 pt-3"><View className={column}>{toolbar}</View></View> : null}
      <ScrollView
        style={{ flex: 1 }}
        // Lets iOS add room for the native tab bar.
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerClassName={`px-5 pb-8 ${toolbar ? "pt-2" : "pt-4"}`}
        contentContainerStyle={Platform.OS === "web" ? { paddingBottom: WEB_TAB_BAR_SPACE } : undefined}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.accent} /> : undefined}
      >
        <View className={column}>{children}</View>
      </ScrollView>
    </View>
  );
}
