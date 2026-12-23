import { AthleteCalendar } from "@/components/athlete/AthleteCalendar";
import { useAppData } from "@/lib/AppContext";

export default function Calendar() {
  const { athleteWorkouts, error, refresh, updateWorkoutCompletion } = useAppData();
  return <AthleteCalendar workouts={athleteWorkouts} error={error} onRefresh={refresh} onUpdateCompletion={updateWorkoutCompletion} />;
}
