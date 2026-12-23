import { AthleteToday } from "@/components/athlete/AthleteToday";
import { AthleteAnnouncement } from "@/components/messages/AthleteAnnouncement";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";

export default function Today() {
  const { athleteWorkouts, error, refresh, updateWorkoutCompletion } = useAppData();
  const { unconfirmed, confirm, refresh: refreshMessages } = useMessages();
  const newest = unconfirmed[0];
  return (
    <AthleteToday
      workouts={athleteWorkouts}
      error={error}
      notice={newest ? <AthleteAnnouncement key={newest.id} announcement={newest} confirmed={false} needsConfirmation onConfirm={confirm} /> : undefined}
      onRefresh={async () => { await Promise.all([refresh?.(), refreshMessages()]); }}
      onUpdateCompletion={updateWorkoutCompletion}
    />
  );
}
