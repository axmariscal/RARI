import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { RosterEntry } from "@/components/roster/useRoster";
import { useAppData } from "@/lib/AppContext";
import { getErrorMessage } from "@/lib/errors";
import { addDays, getMonday, toISODate } from "@/lib/mileage";
import { formatMoment, getRelease, isReleased } from "@/lib/release";
import { isTimeToPlanNextWeek } from "@/lib/roster";
import { useTeam } from "@/lib/TeamContext";
import { hasWorkoutPlan } from "@/lib/workout";

/** Workouts athletes can't see yet, and a way to open them early. Hidden when there are none. */
export function ReleaseCard({ entries }: { entries: RosterEntry[] }) {
  const { releaseWorkouts } = useAppData();
  const { settings } = useTeam();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const today = toISODate(now);
  const nextMonday = addDays(getMonday(today), 7);
  // Only what athletes would otherwise get next, so releasing early never opens a whole season.
  const end = settings.release_mode === "weekly" || isTimeToPlanNextWeek(today) ? addDays(nextMonday, 6) : addDays(nextMonday, -1);
  const held = entries.flatMap((entry) => entry.workouts).filter((workout) =>
    workout.date >= today && workout.date <= end && hasWorkoutPlan(workout) && !isReleased(workout, settings, now)
  );
  if (!held.length) return null;

  const moments = held.map((workout) => getRelease(workout, settings)).filter((release) => release instanceof Date);
  const nextRelease = moments.length ? new Date(Math.min(...moments.map((moment) => moment.getTime()))) : null;

  const release = async () => {
    setBusy(true);
    setError(null);
    try {
      await releaseWorkouts(held.map((workout) => workout.id));
      setConfirming(false);
    } catch (caught) {
      setError(getErrorMessage(caught, "Those weren’t released. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="mb-6 rounded-3xl border border-line bg-surface p-5">
      <View className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-base font-bold text-ink">{held.length} {held.length === 1 ? "workout" : "workouts"} hidden</Text>
          <Text className="mt-0.5 text-sm text-muted">{nextRelease ? `Next opens ${formatMoment(nextRelease, now)}` : "Until you release them"}</Text>
        </View>
        {confirming ? null : (
          <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} className="h-11 justify-center rounded-full bg-control px-5 active:opacity-80">
            <Text className="text-sm font-semibold text-accent">{nextRelease ? "Release early" : "Release now"}</Text>
          </Pressable>
        )}
      </View>
      {confirming ? (
        <View className="mt-4">
          <Text className="text-sm leading-5 text-ink">Show {held.length === 1 ? "this workout" : `these ${held.length} workouts`} to athletes now? This can’t be undone.</Text>
          <View className="mt-3 flex-row gap-2">
            <Pressable disabled={busy} accessibilityRole="button" onPress={() => setConfirming(false)} className="h-11 flex-1 items-center justify-center rounded-full border border-line-strong">
              <Text className="text-sm font-semibold text-ink">Keep hidden</Text>
            </Pressable>
            <Pressable disabled={busy} accessibilityRole="button" onPress={() => void release()} className="h-11 flex-1 items-center justify-center rounded-full bg-primary">
              <Text className="text-sm font-semibold text-white">{busy ? "Releasing…" : "Release now"}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}
