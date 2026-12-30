import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { EventList } from "@/components/messages/EventList";
import { getPastEvents, getUpcomingEvents } from "@/lib/announcements";
import { toISODate } from "@/lib/mileage";
import type { Announcement } from "@/types";

const LIMIT = 2;

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="h-11 justify-center px-1 active:opacity-70">
      <Text className="text-sm font-semibold text-accent">{label}</Text>
    </Pressable>
  );
}

interface Props {
  announcements: Announcement[];
  onPress?: (event: Announcement) => void;
  renderAnswer: (event: Announcement) => ReactNode;
  /** Names the written messages under the events. */
  messagesTitle: string;
  /** The written messages. */
  children: ReactNode;
}

/** The Messages page: events on top by date, then what was written, then events that are over. */
export function EventSections({ announcements, onPress, renderAnswer, messagesTitle, children }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const today = toISODate(new Date());
  const upcoming = getUpcomingEvents(announcements, today);
  const past = getPastEvents(announcements, today);
  const hasMessages = announcements.some((item) => item.event_date === null);
  return (
    <>
      {upcoming.length ? (
        <View className="mb-6">
          <View className="min-h-11 flex-row items-center justify-between">
            <Text accessibilityRole="header" className="text-base font-bold text-ink">Coming up</Text>
            {upcoming.length > LIMIT ? <TextButton label={showAll ? "Show less" : `See all ${upcoming.length}`} onPress={() => setShowAll(!showAll)} /> : null}
          </View>
          <EventList detailed events={showAll ? upcoming : upcoming.slice(0, LIMIT)} onPress={onPress} renderAnswer={renderAnswer} />
        </View>
      ) : null}
      {hasMessages ? (
        <>
          {upcoming.length ? <Text accessibilityRole="header" className="mb-3 text-base font-bold text-ink">{messagesTitle}</Text> : null}
          <View className="gap-3">{children}</View>
        </>
      ) : null}
      {past.length ? (
        <View className="mt-3">
          <View className="items-center"><TextButton label={showPast ? "Hide past events" : "Past events"} onPress={() => setShowPast(!showPast)} /></View>
          {showPast ? <EventList detailed events={past} onPress={onPress} /> : null}
        </View>
      ) : null}
    </>
  );
}
