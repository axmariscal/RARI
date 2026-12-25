import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useAppData } from "@/lib/AppContext";
import { useTheme } from "@/theme";
import type { AccountRole } from "@/types";

/** Shows a workspace only to the role it belongs to. Everyone else goes back to the entry screen. */
export function WorkspaceGate({ role, children }: { role: AccountRole; children: ReactNode }) {
  const { activeRole, athleteProfile, demoMode, loading, session } = useAppData();
  const theme = useTheme();
  if (loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color={theme.accent} /></View>;
  }
  const signedIn = demoMode || session !== null;
  if (!signedIn || activeRole !== role || (role === "athlete" && !athleteProfile)) return <Redirect href="/" />;
  return children;
}
