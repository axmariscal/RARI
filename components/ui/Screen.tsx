import { useState, type ReactNode } from "react";
import { Platform, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// On web the tab bar floats over the top of the page.
const WEB_TAB_BAR_SPACE = 80;

interface Props {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Extra row under the title, such as a search field or view switcher. */
  toolbar?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  onRefresh?: () => Promise<void>;
}

/** Compact fixed header with scrolling content below it. */
export function Screen({ title, subtitle, leading, trailing, toolbar, children, wide = false, onRefresh }: Props) {
  const insets = useSafeAreaInsets();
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
    <View className="flex-1 bg-canvas" style={{ paddingTop: Platform.OS === "web" ? WEB_TAB_BAR_SPACE : insets.top }}>
      <View className="px-5 pb-3 pt-1">
        <View className={column}>
          <View className="min-h-[52px] flex-row items-center gap-3">
            {leading}
            <View className="min-w-0 flex-1">
              <Text accessibilityRole="header" numberOfLines={1} className={`font-bold tracking-tight text-ink ${leading ? "text-xl" : "text-3xl"}`}>{title}</Text>
              {subtitle ? <Text numberOfLines={1} className="mt-0.5 text-sm text-muted">{subtitle}</Text> : null}
            </View>
            {trailing}
          </View>
          {toolbar ? <View className="mt-2">{toolbar}</View> : null}
        </View>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        // Lets iOS add room for the native tab bar.
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerClassName="px-5 pb-8 pt-2"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor="#701A50" /> : undefined}
      >
        <View className={column}>{children}</View>
      </ScrollView>
    </View>
  );
}
