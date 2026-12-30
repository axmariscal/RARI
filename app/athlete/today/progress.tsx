import { router } from "expo-router";
import { AthleteProgress } from "@/components/athlete/AthleteProgress";
import { useAppData } from "@/lib/AppContext";
import { useTeam } from "@/lib/TeamContext";

export default function Progress() {
  const { athleteWorkouts, lockedWorkouts, error, refresh } = useAppData();
  const { passes, races, error: teamError, refresh: refreshTeam } = useTeam();
  return (
    <AthleteProgress
      workouts={athleteWorkouts}
      locked={lockedWorkouts}
      excusedWeeks={passes.map((pass) => pass.week_start)}
      race={races[0]}
      error={error ?? teamError}
      onRefresh={async () => { await Promise.all([refresh?.(), refreshTeam()]); }}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/athlete/today"))}
      onAddRace={() => router.push("/athlete/today/account")}
    />
  );
}
