import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ProgressRing } from "@/components/roster/ProgressRing";
import type { RosterEntry } from "@/components/roster/useRoster";
import { getTodayProgress, listNames } from "@/lib/board";
import { addDays, getMonday, toISODate } from "@/lib/mileage";
import { hasPlanBetween } from "@/lib/roster";
import { useTeam } from "@/lib/TeamContext";

interface Props {
  entries: RosterEntry[];
  today: string;
  onOpen: (athleteId: string, date?: string) => void;
}

interface TileProps {
  label: string;
  value: string;
  detail: string;
  tone: "warm" | "cool" | "quiet";
  onPress?: () => void;
}

const TONES = {
  warm: { box: "bg-warm", text: "text-warm-ink" },
  cool: { box: "bg-cool", text: "text-cool-ink" },
  quiet: { box: "border border-line bg-surface", text: "text-ink" }
};

function Tile({ label, value, detail, tone, onPress }: TileProps): ReactNode {
  const { box, text } = TONES[tone];
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} accessibilityLabel={`${label}: ${value}. ${detail}`} onPress={onPress} className={`min-h-[116px] flex-1 justify-between rounded-3xl p-4 active:opacity-80 ${box}`}>
      <Text className={`text-sm font-semibold ${text}`}>{label}</Text>
      <Text className={`text-3xl font-bold tracking-tight ${text}`}>{value}</Text>
      <Text numberOfLines={1} className={`text-sm ${text}`}>{detail}</Text>
    </Pressable>
  );
}

/** Today, who needs the coach, and how far ahead the team is planned. */
export function TeamTiles({ entries, today, onOpen }: Props) {
  const { settings } = useTeam();
  const progress = getTodayProgress(entries.map((entry) => ({ name: entry.athlete.name, workouts: entry.workouts })), today);
  const attention = entries.filter((entry) => entry.status.needsAttention);

  const monthly = settings.planning_rhythm === "monthly";
  const now = new Date();
  const nextMonday = addDays(getMonday(today), 7);
  const start = monthly ? toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 1)) : nextMonday;
  const end = monthly ? toISODate(new Date(now.getFullYear(), now.getMonth() + 2, 0)) : addDays(nextMonday, 6);
  const unplanned = entries.filter((entry) => !hasPlanBetween(entry.workouts, start, end));

  return (
    <View className="mb-3 gap-3">
      <View accessible accessibilityLabel={progress.total ? `${progress.done} of ${progress.total} runs done today. ${progress.waiting.length ? `Still to run: ${listNames(progress.waiting)}` : ""}` : "No runs today"} className="flex-row items-center gap-4 rounded-3xl border border-line bg-surface p-4">
        <ProgressRing done={progress.done} total={progress.total} />
        <View className="min-w-0 flex-1">
          <Text className="text-lg font-bold text-ink">{progress.total === 0 ? "No runs today" : progress.done === progress.total ? "Everyone’s done today" : "Done today"}</Text>
          <Text className="mt-0.5 text-base leading-6 text-muted">
            {progress.total === 0 ? "A quiet day for the team" : progress.waiting.length ? `${listNames(progress.waiting)} still to run` : "Every run is logged"}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-3">
        <Tile
          label="Needs you"
          value={String(attention.length)}
          detail={attention.length ? listNames(attention.map((entry) => entry.athlete.name)) : "All on track"}
          tone={attention.length ? "warm" : "quiet"}
          onPress={attention.length ? () => onOpen(attention[0].athlete.id, attention[0].status.date) : undefined}
        />
        <Tile
          label={monthly ? "Next month" : "Next week"}
          value={`${entries.length - unplanned.length}/${entries.length}`}
          detail={unplanned.length ? `Plan ${unplanned[0].athlete.name.split(/\s+/)[0]} next` : "Everyone’s planned"}
          tone="cool"
          onPress={unplanned.length ? () => onOpen(unplanned[0].athlete.id, start) : undefined}
        />
      </View>
    </View>
  );
}
