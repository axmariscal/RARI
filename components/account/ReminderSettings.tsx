import { useEffect, useState } from "react";
import { Platform, Switch, Text, View } from "react-native";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { TimePicker } from "@/components/ui/TimePicker";
import { getErrorMessage } from "@/lib/errors";
import { hasNotificationsOn, turnOffNotifications, turnOnNotifications } from "@/lib/notifications";
import { useTheme } from "@/theme";
import type { CoachSettings } from "@/types";

interface Props {
  settings: CoachSettings;
  onSave: (settings: CoachSettings) => Promise<void>;
}

const rhythms: { value: CoachSettings["planning_rhythm"]; label: string }[] = [
  { value: "weekly", label: "Week by week" },
  { value: "monthly", label: "Month by month" }
];

/** How the coach plans, and what Mari may send them. Each change saves straight away. */
export function ReminderSettings({ settings, onSave }: Props) {
  const theme = useTheme();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void hasNotificationsOn().then(setOn);
  }, []);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(getErrorMessage(caught, fallback));
    } finally {
      setBusy(false);
    }
  };
  const save = (next: Partial<CoachSettings>) => void run(() => onSave({ ...settings, ...next }), "Your settings weren’t saved. Try again.");

  const toggle = (value: boolean) => void run(async () => {
    if (value) {
      // Reminders need a saved time zone, even for coaches who never change a setting.
      await onSave(settings);
      await turnOnNotifications();
    } else {
      await turnOffNotifications();
    }
    setOn(value);
  }, "That didn’t work. Try again.");

  const switchColors = { trackColor: { true: theme.primary, false: theme.track }, thumbColor: "#FFFFFF" };
  return (
    <View className="mt-4 rounded-3xl border border-line bg-surface p-5">
      <Text className="mb-3 text-base font-bold text-ink">I plan</Text>
      <ChoiceChips options={rhythms} value={settings.planning_rhythm} disabled={busy} onChange={(planning_rhythm) => save({ planning_rhythm })} />

      {Platform.OS !== "web" ? (
        <View className="mt-5 border-t border-line pt-4">
          <View className="min-h-11 flex-row items-center justify-between gap-4">
            <Text className="flex-1 text-base font-bold text-ink">Notifications on this phone</Text>
            <Switch disabled={busy} value={on} onValueChange={toggle} accessibilityLabel="Notifications on this phone" {...switchColors} />
          </View>
          <Text className="mt-1 text-sm leading-5 text-muted">Injury and illness reports arrive right away. Everything else is one summary a day and at most two planning alerts, never overnight.</Text>
          {on ? (
            <>
              <View className="mt-3 min-h-11 flex-row items-center justify-between gap-4">
                <Text className="flex-1 text-base text-ink">Daily summary</Text>
                <Switch disabled={busy} value={settings.summary_enabled} onValueChange={(summary_enabled) => save({ summary_enabled })} accessibilityLabel="Daily summary" {...switchColors} />
              </View>
              {settings.summary_enabled ? <View className="mt-2"><TimePicker label="Summary at" value={settings.summary_time} onChange={(summary_time) => save({ summary_time })} /></View> : null}
            </>
          ) : null}
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}
