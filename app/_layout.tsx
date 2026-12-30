import "../global.css";
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "@/lib/AppContext";
import { MessagesProvider } from "@/lib/MessagesContext";
import { TeamProvider } from "@/lib/TeamContext";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme";

export default function RootLayout() {
  const theme = useTheme();

  useEffect(() => {
    if (!supabase || Platform.OS === "web") return;
    const client = supabase;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    });

    if (AppState.currentState === "active") {
      void client.auth.startAutoRefresh();
    }

    return () => {
      subscription.remove();
      client.auth.stopAutoRefresh();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <TeamProvider>
            <MessagesProvider>
              <StatusBar style="auto" />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.canvas } }} />
            </MessagesProvider>
          </TeamProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
