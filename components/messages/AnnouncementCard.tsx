import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { formatEvent, formatPosted, getCategoryLabel } from "@/lib/announcements";
import type { Announcement } from "@/types";

interface Props {
  announcement: Announcement;
  /** Draws attention to a message that still needs confirming. */
  highlighted?: boolean;
  children?: ReactNode;
}

export function AnnouncementCard({ announcement, highlighted = false, children }: Props) {
  const event = formatEvent(announcement);
  return (
    <View className={`rounded-3xl border bg-white p-5 ${highlighted ? "border-magenta" : "border-[#F0E2EA]"}`}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="text-sm font-semibold text-magenta">{getCategoryLabel(announcement.category)}{announcement.pinned ? " · Pinned" : ""}</Text>
        <Text className="text-xs text-muted">{formatPosted(announcement)}</Text>
      </View>
      <Text accessibilityRole="header" className="mt-1 text-lg font-bold leading-6 text-ink">{announcement.title}</Text>
      {event ? <Text className="mt-1 text-base font-semibold leading-6 text-ink">{event}</Text> : null}
      {announcement.body ? <Text className="mt-2 text-base leading-6 text-ink">{announcement.body}</Text> : null}
      {children}
    </View>
  );
}
