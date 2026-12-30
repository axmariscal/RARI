import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { EventList, formatTimeAndPlace } from "@/components/messages/EventList";
import type { Announcement } from "@/types";

/** Today's events, above the cards on Home. Nothing shows on other days. */
export function TodayEvents({ events, today, onOpen, describe }: { events: Announcement[]; today: string; onOpen: () => void; describe?: (event: Announcement) => string }) {
  const happening = events.filter((event) => event.event_date === today);
  if (!happening.length) return null;
  return (
    <View className="mb-4 rounded-3xl border border-line bg-surface px-4">
      {happening.map((event, index) => {
        const detail = [formatTimeAndPlace(event), describe?.(event)].filter(Boolean).join(" · ");
        return (
          <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={`Today, ${event.title}. ${detail}`} onPress={onOpen} className={`min-h-16 flex-row items-center gap-3 py-3 active:opacity-70 ${index ? "border-t border-line" : ""}`}>
            <View className="min-w-0 flex-1">
              <Text className="text-base font-semibold text-ink"><Text className="text-accent">Today</Text>  {event.title}</Text>
              {detail ? <Text className="mt-0.5 text-sm leading-5 text-muted">{detail}</Text> : null}
            </View>
            <Text className="text-xl text-accent">›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface Props {
  events: Announcement[];
  today: string;
  limit: number;
  onOpen: () => void;
  renderAnswer: (event: Announcement) => ReactNode;
}

/** The next events after today, at the bottom of Home. Gone when there are none. */
export function ComingUp({ events, today, limit, onOpen, renderAnswer }: Props) {
  const later = events.filter((event) => event.event_date !== today);
  if (!later.length) return null;
  return (
    <View className="mt-5">
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className="text-base font-bold text-ink">Coming up</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="See all events" onPress={onOpen} className="h-11 justify-center pl-4 active:opacity-70">
          <Text className="text-sm font-semibold text-accent">See all</Text>
        </Pressable>
      </View>
      <EventList events={later.slice(0, limit)} renderAnswer={renderAnswer} />
    </View>
  );
}
