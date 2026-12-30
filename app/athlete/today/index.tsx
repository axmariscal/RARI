import { useEffect } from "react";
import { router } from "expo-router";
import { AthleteToday } from "@/components/athlete/AthleteToday";
import { ReportCard } from "@/components/athlete/ReportCard";
import { getUpcomingEvents } from "@/lib/announcements";
import { toISODate } from "@/lib/mileage";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";
import { useTeam } from "@/lib/TeamContext";

const DAY = 86_400_000;

export default function Today() {
  const { athleteProfile, athleteWorkouts, lockedWorkouts, error, refresh, updateWorkoutCompletion, saveRunFeedback } = useAppData();
  const { announcements, unconfirmed, confirm, answer, refresh: refreshMessages } = useMessages();
  const { reports, passes, races, error: teamError, refresh: refreshTeam, sendReport, resolveReport } = useTeam();

  // Opens the next workout on time if the app is already on screen.
  useEffect(() => {
    const waits = lockedWorkouts.flatMap((item) => item.releases_at ? [new Date(item.releases_at).getTime() - Date.now()] : []);
    const next = Math.min(...waits.filter((wait) => wait > 0));
    if (!refresh || next > DAY) return;
    const timer = setTimeout(() => void refresh(), next + 1000);
    return () => clearTimeout(timer);
  }, [lockedWorkouts, refresh]);

  return (
    <AthleteToday
      name={athleteProfile?.name}
      workouts={athleteWorkouts}
      locked={lockedWorkouts}
      excusedWeeks={passes.map((pass) => pass.week_start)}
      race={races[0]}
      error={error ?? teamError}
      message={unconfirmed.find((item) => item.event_date === null)}
      onConfirmMessage={confirm}
      events={getUpcomingEvents(announcements, toISODate(new Date()))}
      athleteId={athleteProfile?.id ?? ""}
      onAnswerEvent={answer}
      onSeeEvents={() => router.push("/athlete/messages")}
      footer={<ReportCard report={reports[0]} onSend={sendReport} onResolve={resolveReport} />}
      onSeeProgress={() => router.push("/athlete/today/progress")}
      onRefresh={async () => { await Promise.all([refresh?.(), refreshMessages(), refreshTeam()]); }}
      onUpdateCompletion={updateWorkoutCompletion}
      onSaveFeedback={saveRunFeedback}
    />
  );
}
