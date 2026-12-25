import { Text, View } from "react-native";
import { AthleteAnnouncement } from "@/components/messages/AthleteAnnouncement";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";

export function AthleteMessages() {
  const { athleteProfile } = useAppData();
  const { announcements, unconfirmed, confirm, error, loading, refresh } = useMessages();
  if (!athleteProfile) return null;

  return (
    <Screen title="Messages" subtitle={unconfirmed.length ? `${unconfirmed.length} to confirm` : "From your coach"} onRefresh={refresh}>
      <ErrorNotice message={error} />
      {announcements.length ? (
        <View className="gap-3">
          {announcements.map((announcement) => (
            <AthleteAnnouncement
              key={announcement.id}
              announcement={announcement}
              confirmed={announcement.confirmedAthleteIds.includes(athleteProfile.id)}
              needsConfirmation={unconfirmed.includes(announcement)}
              onConfirm={confirm}
            />
          ))}
        </View>
      ) : loading || error ? null : (
        <View className="items-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12">
          <Text className="text-lg font-bold text-ink">No messages yet</Text>
          <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-muted">Practice changes and race details from your coach will show up here.</Text>
        </View>
      )}
    </Screen>
  );
}
