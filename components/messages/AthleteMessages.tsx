import { Text, View } from "react-native";
import { AthleteAnnouncement } from "@/components/messages/AthleteAnnouncement";
import { EventAnswer } from "@/components/messages/EventList";
import { EventSections } from "@/components/messages/EventSections";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";

export function AthleteMessages() {
  const { athleteProfile } = useAppData();
  const { announcements, unconfirmed, confirm, answer, error, loading, refresh } = useMessages();
  if (!athleteProfile) return null;

  return (
    <Screen title="Messages" subtitle={unconfirmed.length ? `${unconfirmed.length} to answer` : "From your coach"} onRefresh={refresh}>
      <ErrorNotice message={error} />
      {announcements.length ? (
        <EventSections
          announcements={announcements}
          messagesTitle="From your coach"
          renderAnswer={(event) => <EventAnswer event={event} athleteId={athleteProfile.id} onAnswer={answer} />}
        >
          {announcements.filter((item) => item.event_date === null).map((announcement) => (
            <AthleteAnnouncement
              key={announcement.id}
              announcement={announcement}
              confirmed={announcement.confirmedAthleteIds.includes(athleteProfile.id)}
              needsConfirmation={unconfirmed.includes(announcement)}
              onConfirm={confirm}
            />
          ))}
        </EventSections>
      ) : loading || error ? null : (
        <View className="items-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12">
          <Text className="text-lg font-bold text-ink">No messages yet</Text>
          <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-muted">Messages, practices and races from your coach will show up here.</Text>
        </View>
      )}
    </Screen>
  );
}
