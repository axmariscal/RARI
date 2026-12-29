import { Text, View } from "react-native";
import { getLockedDetail, getLockedTitle } from "@/components/athlete/LockedDay";
import { formatMiles, fromISODate } from "@/lib/mileage";
import { getWorkoutTitle } from "@/lib/workout";
import type { GoalRace, LockedWorkout, Workout } from "@/types";

interface Props {
  today: string;
  tomorrow?: Workout;
  tomorrowLocked?: LockedWorkout;
  race?: GoalRace;
}

function describeCountdown(today: string, raceDate: string): string {
  const days = Math.round((fromISODate(raceDate).getTime() - fromISODate(today).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days < 21 ? `${days} days` : `${Math.round(days / 7)} weeks`;
}

/** Tomorrow and the goal race. Hidden when there's nothing to say. */
export function ComingUp({ today, tomorrow, tomorrowLocked, race }: Props) {
  const rows: { label: string; title: string; value: string | null }[] = [];
  if (tomorrow) {
    rows.push({ label: "Tomorrow", title: getWorkoutTitle(tomorrow), value: tomorrow.planned_miles !== null ? `${formatMiles(tomorrow.planned_miles)} mi` : null });
  } else if (tomorrowLocked) {
    rows.push({ label: "Tomorrow", title: getLockedTitle(tomorrowLocked), value: getLockedDetail(tomorrowLocked) });
  }
  if (race && race.race_date >= today) {
    rows.push({ label: "Goal race", title: race.name, value: describeCountdown(today, race.race_date) });
  }
  if (!rows.length) return null;

  return (
    <View className="mt-3 rounded-3xl border border-line bg-surface px-5 py-1">
      {rows.map((row, index) => (
        <View key={row.label} className={`flex-row items-center justify-between gap-4 py-4 ${index ? "border-t border-line" : ""}`}>
          <View className="min-w-0 flex-1">
            <Text className="text-sm text-muted">{row.label}</Text>
            <Text numberOfLines={1} className="mt-0.5 text-base font-bold text-ink">{row.title}</Text>
          </View>
          {row.value ? <Text className="max-w-[55%] text-right text-sm font-bold text-accent">{row.value}</Text> : null}
        </View>
      ))}
    </View>
  );
}
