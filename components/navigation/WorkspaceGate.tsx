import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useAppData } from "@/lib/AppContext";
import type { AccountRole } from "@/types";

/** Shows a workspace only to the role it belongs to. Everyone else goes back to the entry screen. */
export function WorkspaceGate({ role, children }: { role: AccountRole; children: ReactNode }) {
  const { activeRole, athleteProfile, demoMode, loading, session } = useAppData();
  if (loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#701A50" /></View>;
  }
  const signedIn = demoMode || session !== null;
  if (!signedIn || activeRole !== role || (role === "athlete" && !athleteProfile)) return <Redirect href="/" />;
  return children;
}
