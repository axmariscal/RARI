import "../global.css";
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "@/lib/AppContext";
import { supabase } from "@/lib/supabase";

export default function RootLayout() {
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
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F5F6F1" } }} />
      </AppProvider>
    </SafeAreaProvider>
  );
}
