import { useState } from "react";
import { Pressable, Text } from "react-native";
import { AccountScreen } from "@/components/account/AccountScreen";
import { ReleaseSettingsModal } from "@/components/account/ReleaseSettingsModal";
import { ReminderSettings } from "@/components/account/ReminderSettings";
import { useAppData } from "@/lib/AppContext";
import { describeSettings } from "@/lib/release";
import { useTeam } from "@/lib/TeamContext";

export default function CoachAccount() {
  const { session, demoMode } = useAppData();
  const { settings, saveSettings } = useTeam();
  const [editingRelease, setEditingRelease] = useState(false);
  return (
    <AccountScreen name="Coach" detail={demoMode ? "Demo mode. Changes stay on this device." : session?.user.email} otherRole="athlete">
      <Pressable accessibilityRole="button" onPress={() => setEditingRelease(true)} className="mt-4 min-h-14 justify-center rounded-2xl border border-line bg-surface px-5 py-3 active:opacity-80">
        <Text className="font-semibold text-ink">When athletes see workouts</Text>
        <Text className="mt-0.5 text-sm text-muted">{describeSettings(settings)}</Text>
      </Pressable>
      <ReminderSettings settings={settings} onSave={saveSettings} />
      <ReleaseSettingsModal visible={editingRelease} settings={settings} onClose={() => setEditingRelease(false)} onSave={saveSettings} />
    </AccountScreen>
  );
}
