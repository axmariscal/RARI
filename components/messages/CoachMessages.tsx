import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AnnouncementCard } from "@/components/messages/AnnouncementCard";
import { ComposeModal } from "@/components/messages/ComposeModal";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";
import type { Announcement } from "@/types";

/** "Waiting on Ana, Ben and 3 others" */
function describeWaiting(names: string[]): string {
  if (names.length <= 2) return `Waiting on ${names.join(" and ")}`;
  const others = names.length - 2;
  return `Waiting on ${names.slice(0, 2).join(", ")} and ${others} ${others === 1 ? "other" : "others"}`;
}

export function CoachMessages() {
  const { athletes, demoMode } = useAppData();
  const { announcements, error, loading, refresh, remove, save } = useMessages();
  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState<Announcement | undefined>();
  const connected = athletes.filter((athlete) => demoMode || athlete.auth_user_id);

  const open = (announcement?: Announcement) => {
    setEditing(announcement);
    setComposing(true);
  };

  return (
    <>
      <Screen
        title="Messages"
        subtitle="Updates for your whole team"
        trailing={<HeaderButton symbol label="+" accessibilityLabel="New message" onPress={() => open()} />}
        onRefresh={refresh}
      >
        <ErrorNotice message={error} />
        {announcements.length ? (
          <View className="gap-3">
            {announcements.map((announcement) => {
              const waiting = connected.filter((athlete) => !announcement.confirmedAthleteIds.includes(athlete.id));
              const confirmed = connected.length - waiting.length;
              return (
                <AnnouncementCard key={announcement.id} announcement={announcement}>
                  <View className="mt-4 flex-row items-center justify-between gap-3 border-t border-[#F0E2EA] pt-3">
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-semibold text-ink">
                        {connected.length ? `Confirmed by ${confirmed} of ${connected.length}` : "No connected athletes yet"}
                      </Text>
                      {connected.length && waiting.length ? <Text numberOfLines={2} className="mt-0.5 text-sm text-muted">{describeWaiting(waiting.map((athlete) => athlete.name))}</Text> : null}
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${announcement.title}`} onPress={() => open(announcement)} className="h-11 justify-center rounded-full bg-[#F4E8EF] px-5 active:opacity-80">
                      <Text className="text-sm font-semibold text-magenta">Edit</Text>
                    </Pressable>
                  </View>
                </AnnouncementCard>
              );
            })}
          </View>
        ) : loading || error ? null : (
          <View className="items-center rounded-3xl border border-dashed border-[#E5C8D7] bg-white px-6 py-12">
            <Text className="text-lg font-bold text-ink">No messages yet</Text>
            <Text className="mb-5 mt-2 max-w-sm text-center text-sm leading-5 text-muted">Send practice changes and race details to everyone at once, and see who has confirmed.</Text>
            <PrimaryButton label="Message your team" onPress={() => open()} />
          </View>
        )}
      </Screen>
      <ComposeModal
        visible={composing}
        announcement={editing}
        athleteCount={athletes.length}
        reachableCount={connected.length}
        onClose={() => setComposing(false)}
        onSave={save}
        onDelete={remove}
      />
    </>
  );
}
