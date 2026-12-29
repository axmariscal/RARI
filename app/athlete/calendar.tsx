import { AthleteCalendar } from "@/components/athlete/AthleteCalendar";
import { useAppData } from "@/lib/AppContext";

export default function Calendar() {
  const { athleteWorkouts, lockedWorkouts, error, refresh, updateWorkoutCompletion, saveRunFeedback } = useAppData();
  return <AthleteCalendar workouts={athleteWorkouts} locked={lockedWorkouts} error={error} onRefresh={refresh} onUpdateCompletion={updateWorkoutCompletion} onSaveFeedback={saveRunFeedback} />;
}
