import { useState } from "react";
import { Pressable, Text } from "react-native";
import { AccountScreen } from "@/components/account/AccountScreen";
import { ReleaseSettingsModal } from "@/components/account/ReleaseSettingsModal";
import { QuickRepliesModal } from "@/components/account/QuickRepliesModal";
import { ReminderSettings } from "@/components/account/ReminderSettings";
import { useAppData } from "@/lib/AppContext";
import { describeSettings } from "@/lib/release";
import { useTeam } from "@/lib/TeamContext";

export default function CoachAccount() {
  const { athleteProfile, session, demoMode } = useAppData();
  const { settings, saveSettings } = useTeam();
  const [editingRelease, setEditingRelease] = useState(false);
  const [editingReplies, setEditingReplies] = useState(false);
  return (
    <AccountScreen name="Coach" detail={demoMode ? "Demo mode. Changes stay on this device." : session?.user.email} otherRole="athlete" switchDetail={demoMode ? `See the app as ${athleteProfile?.name ?? "an athlete"} does` : "Your own training"}>
      <Pressable accessibilityRole="button" onPress={() => setEditingRelease(true)} className="mt-4 min-h-14 justify-center rounded-2xl border border-line bg-surface px-5 py-3 active:opacity-80">
        <Text className="font-semibold text-ink">When athletes see workouts</Text>
        <Text className="mt-0.5 text-sm text-muted">{describeSettings(settings)}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setEditingReplies(true)} className="mt-2 min-h-14 justify-center rounded-2xl border border-line bg-surface px-5 py-3 active:opacity-80">
        <Text className="font-semibold text-ink">Swipe replies</Text>
        <Text className="mt-0.5 text-sm text-muted">{settings.quick_replies ? "In your own words" : "Make them sound like you"}</Text>
      </Pressable>
      <ReminderSettings settings={settings} onSave={saveSettings} />
      <ReleaseSettingsModal visible={editingRelease} settings={settings} onClose={() => setEditingRelease(false)} onSave={saveSettings} />
      <QuickRepliesModal visible={editingReplies} replies={settings.quick_replies} onClose={() => setEditingReplies(false)} onSave={(quick_replies) => saveSettings({ ...settings, quick_replies })} />
    </AccountScreen>
  );
}
