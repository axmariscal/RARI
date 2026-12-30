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
  /** Who the other workspace belongs to, when it isn't obvious. */
  switchDetail?: string;
  /** Settings that belong to one workspace. */
  children?: ReactNode;
}

export function AccountScreen({ name, detail, avatar, photo, otherRole, switchDetail, children }: Props) {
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
      <View className="flex-row items-center gap-4 rounded-3xl border border-line bg-surface p-5">
        {avatar}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-xl font-bold text-ink">{name}</Text>
          {detail ? <Text numberOfLines={2} className="mt-0.5 text-sm text-muted">{detail}</Text> : null}
          {photo ? (
            <Pressable disabled={photo.disabled} accessibilityRole="button" onPress={photo.onPress} className="h-11 justify-center self-start">
              <Text className="text-sm font-semibold text-accent">{photo.label}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {accountRoles.includes(otherRole) ? (
        <Pressable accessibilityRole="button" onPress={() => void run(() => setActiveRole(otherRole), "Unable to switch view.")} className="mt-4 min-h-14 justify-center rounded-2xl border border-line bg-surface px-5 py-3 active:opacity-80">
          <Text className="font-semibold text-accent">Switch to {otherRole} view</Text>
          {switchDetail ? <Text className="mt-0.5 text-sm text-muted">{switchDetail}</Text> : null}
        </Pressable>
      ) : null}
      {children}
      {session ? (
        <View className="mt-4 gap-2">
          <Pressable accessibilityRole="button" onPress={() => void run(signOut, "Unable to sign out.")} className="h-14 justify-center rounded-2xl border border-line bg-surface px-5 active:opacity-80">
            <Text className="font-semibold text-ink">Sign out</Text>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}
