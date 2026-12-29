import { Text, View } from "react-native";
import type { RosterEntry } from "@/components/roster/useRoster";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Tile } from "@/components/ui/Tile";
import { getTodayProgress, listNames } from "@/lib/board";
import { addDays, getMonday, toISODate } from "@/lib/mileage";
import { hasPlanBetween } from "@/lib/roster";
import { useTeam } from "@/lib/TeamContext";

interface Props {
  entries: RosterEntry[];
  today: string;
  onOpen: (athleteId: string, date?: string) => void;
}

/** Who has run today, and how far ahead the team is planned. */
export function TeamTiles({ entries, today, onOpen }: Props) {
  const { settings } = useTeam();
  const progress = getTodayProgress(entries.map((entry) => ({ name: entry.athlete.name, workouts: entry.workouts })), today);

  const monthly = settings.planning_rhythm === "monthly";
  const now = new Date();
  const nextMonday = addDays(getMonday(today), 7);
  const start = monthly ? toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 1)) : nextMonday;
  const end = monthly ? toISODate(new Date(now.getFullYear(), now.getMonth() + 2, 0)) : addDays(nextMonday, 6);
  const unplanned = entries.filter((entry) => !hasPlanBetween(entry.workouts, start, end));

  const waiting = progress.waiting.length ? `${listNames(progress.waiting)} to go` : progress.total ? "Everyone’s done" : "No runs today";
  return (
    <View className="mb-3 flex-row gap-3">
      <View accessible accessibilityLabel={`${progress.done} of ${progress.total} runs done today. ${waiting}`} className="min-h-[148px] flex-1 justify-between gap-2 rounded-3xl border border-line bg-surface p-4">
        <Text className="text-sm font-semibold text-ink">Done today</Text>
        <ProgressRing share={progress.total ? progress.done / progress.total : 0} label={progress.total ? `${progress.done}/${progress.total}` : "–"} />
        <Text numberOfLines={2} className="text-sm text-muted">{waiting}</Text>
      </View>
      <Tile
        label={monthly ? "Next month planned" : "Next week planned"}
        value={`${entries.length - unplanned.length}/${entries.length}`}
        detail={unplanned.length ? `Plan ${unplanned[0].athlete.name.split(/\s+/)[0]} next` : "Everyone’s planned"}
        tone="cool"
        onPress={unplanned.length ? () => onOpen(unplanned[0].athlete.id, start) : undefined}
      />
    </View>
  );
}
