import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import type { AccountRole } from "@/types";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  name: string;
  detail?: string;
  avatar?: ReactNode;
  photo?: { label: string; disabled: boolean; error: string | null; onPress: () => void };
  /** The other workspace this login may also have. */
  otherRole: AccountRole;
}

export function AccountScreen({ name, detail, avatar, photo, otherRole }: Props) {
  const { accountRoles, session, setActiveRole, signOut } = useAppData();
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(getErrorMessage(caught, fallback));
    }
  };

  return (
    <Screen title="Account">
      <ErrorNotice message={error ?? photo?.error ?? null} />
      <View className="flex-row items-center gap-4 rounded-3xl border border-[#F0E2EA] bg-white p-5">
        {avatar}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-xl font-bold text-ink">{name}</Text>
          {detail ? <Text numberOfLines={2} className="mt-0.5 text-sm text-muted">{detail}</Text> : null}
          {photo ? (
            <Pressable disabled={photo.disabled} accessibilityRole="button" onPress={photo.onPress} className="h-11 justify-center self-start">
              <Text className="text-sm font-semibold text-magenta">{photo.label}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {session ? (
        <View className="mt-4 gap-2">
          {accountRoles.includes(otherRole) ? (
            <Pressable accessibilityRole="button" onPress={() => void run(() => setActiveRole(otherRole), "Unable to switch workspace.")} className="h-14 justify-center rounded-2xl border border-[#F0E2EA] bg-white px-5 active:opacity-80">
              <Text className="font-semibold text-magenta">Switch to {otherRole} workspace</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => void run(signOut, "Unable to sign out.")} className="h-14 justify-center rounded-2xl border border-[#F0E2EA] bg-white px-5 active:opacity-80">
            <Text className="font-semibold text-ink">Sign out</Text>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}
