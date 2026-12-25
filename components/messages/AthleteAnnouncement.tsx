import { useState } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import { AnnouncementCard } from "@/components/messages/AnnouncementCard";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import type { Announcement } from "@/types";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  announcement: Announcement;
  confirmed: boolean;
  /** Older messages no longer ask for confirmation. */
  needsConfirmation: boolean;
  onConfirm: (id: string) => Promise<void>;
}

export function AthleteAnnouncement({ announcement, confirmed, needsConfirmation, onConfirm }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setSaving(true);
    setError(null);
    try {
      await onConfirm(announcement.id);
      AccessibilityInfo.announceForAccessibility("Confirmed");
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnnouncementCard announcement={announcement} highlighted={needsConfirmation}>
      {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-700">{error}</Text> : null}
      {needsConfirmation ? (
        <View className="mt-4"><PrimaryButton disabled={saving} label={saving ? "Saving…" : "Got it"} onPress={() => void confirm()} /></View>
      ) : confirmed ? <Text className="mt-3 text-sm font-semibold text-muted">✓ You confirmed this</Text> : null}
    </AnnouncementCard>
  );
}
