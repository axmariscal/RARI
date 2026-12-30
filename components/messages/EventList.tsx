import { useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import { formatEventTime } from "@/lib/announcements";
import { getErrorMessage } from "@/lib/errors";
import { fromISODate } from "@/lib/mileage";
import type { Announcement } from "@/types";

export type AnswerEvent = (id: string, going: boolean) => Promise<void>;

/** "7:30 AM, Riverside Park", or an empty string. */
export function formatTimeAndPlace({ event_time, location }: Pick<Announcement, "event_time" | "location">): string {
  return [event_time ? formatEventTime(event_time) : null, location || null].filter(Boolean).join(", ");
}

interface ListProps {
  events: Announcement[];
  /** Shows what the coach wrote about each event. */
  detailed?: boolean;
  /** Opens an event to edit it. Coaches only. */
  onPress?: (event: Announcement) => void;
  /** Shown under each event: the athlete's answer, or who is going. */
  renderAnswer?: (event: Announcement) => ReactNode;
}

/** Events with their dates down the side. */
export function EventList({ events, detailed = false, onPress, renderAnswer }: ListProps) {
  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-surface px-4">
      {events.map((event, index) => {
        const date = fromISODate(event.event_date!);
        const detail = formatTimeAndPlace(event);
        const about = (
          <View className="min-h-11">
            <View className="flex-row items-baseline justify-between gap-3">
              <Text className="min-w-0 flex-1 text-base font-semibold text-ink">{event.title}</Text>
              {onPress ? <Text className="text-sm font-semibold text-accent">Edit</Text> : null}
            </View>
            {detail ? <Text className="mt-0.5 text-sm leading-5 text-muted">{detail}</Text> : null}
            {detailed && event.body ? <Text className="mt-1.5 text-base leading-6 text-ink">{event.body}</Text> : null}
          </View>
        );
        return (
          <View key={event.id} className={`flex-row gap-3.5 py-3.5 ${index ? "border-t border-line" : ""}`}>
            <View className="w-[50px] items-center self-start rounded-2xl bg-accent-soft py-1.5" accessible accessibilityLabel={date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}>
              <Text maxFontSizeMultiplier={1.2} className="text-xs text-accent">{date.toLocaleDateString(undefined, { month: "short" })}</Text>
              <Text maxFontSizeMultiplier={1.2} className="text-xl font-bold leading-6 text-accent">{date.getDate()}</Text>
              <Text maxFontSizeMultiplier={1.2} className="text-xs text-accent">{date.toLocaleDateString(undefined, { weekday: "short" })}</Text>
            </View>
            <View className="min-w-0 flex-1">
              {onPress ? (
                <Pressable accessibilityRole="button" accessibilityHint="Edit this event" onPress={() => onPress(event)} className="active:opacity-70">{about}</Pressable>
              ) : <View accessible>{about}</View>}
              {renderAnswer?.(event)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** "Going" or "Can't make it", which can be changed later. */
export function EventAnswer({ event, athleteId, onAnswer }: { event: Announcement; athleteId: string; onAnswer: AnswerEvent }) {
  const current: boolean | undefined = event.answers[athleteId];
  const [changing, setChanging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answer = async (going: boolean) => {
    setSaving(true);
    setError(null);
    try {
      if (going !== current) await onAnswer(event.id, going);
      setChanging(false);
      AccessibilityInfo.announceForAccessibility(going ? "You’re going" : "You can’t make it");
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {current === undefined || changing ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {[true, false].map((going) => (
            <Pressable key={String(going)} disabled={saving} accessibilityRole="button" accessibilityState={{ disabled: saving, selected: current === going }} accessibilityLabel={`${going ? "Going" : "Can’t make it"}, ${event.title}`} onPress={() => void answer(going)} className={`h-11 justify-center rounded-full px-5 active:opacity-70 ${going ? "bg-accent-soft" : "bg-control"} ${saving ? "opacity-60" : ""}`}>
              <Text className={`text-sm font-semibold ${going ? "text-accent" : "text-ink"}`}>{going ? "Going" : "Can’t make it"}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${current ? "You’re going" : "You can’t make it"} to ${event.title}. Change your answer`} onPress={() => setChanging(true)} className="min-h-11 justify-center py-1 active:opacity-70">
          <Text className="text-sm text-muted">{current ? "✓ You’re going" : "You can’t make it"}  <Text className="font-semibold text-accent">Change</Text></Text>
        </Pressable>
      )}
      {error ? <Text accessibilityRole="alert" className="mt-1 text-sm text-danger">{error}</Text> : null}
    </>
  );
}

/** Who has said they are going, for the coach. */
export function EventCount({ children }: { children: string }) {
  return <Text className="mt-1.5 text-sm font-medium leading-5 text-accent">{children}</Text>;
}
