import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { RosterEntry } from "@/components/roster/useRoster";
import { useAppData } from "@/lib/AppContext";
import { getErrorMessage } from "@/lib/errors";

const MAX_WINS = 3;

interface Props {
  entries: RosterEntry[];
  onSelect: (entry: RosterEntry) => void;
}

/** Athletes having a good week, with one-tap praise on their latest run. */
export function WinsCard({ entries, onSelect }: Props) {
  const { replyToRun } = useAppData();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Those still waiting to hear something come first.
  const wins = entries
    .filter((entry) => entry.win && !entry.status.needsAttention)
    .sort((a, b) => Number(Boolean(b.win?.workout)) - Number(Boolean(a.win?.workout)))
    .slice(0, MAX_WINS);
  if (!wins.length) return null;

  const praise = async (workoutId: string) => {
    setBusyId(workoutId);
    setError(null);
    try {
      await replyToRun(workoutId, "Nice work!");
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t sent. Try again."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View className="mb-6">
      <Text accessibilityRole="header" className="mb-3 text-base font-bold text-ink">Going well</Text>
      <View className="rounded-3xl border border-line bg-surface px-5 py-1">
        {wins.map((entry, index) => {
          const workout = entry.win?.workout;
          return (
            <View key={entry.athlete.id} className={`flex-row items-center gap-3 py-3 ${index ? "border-t border-line" : ""}`}>
              <Pressable accessibilityRole="button" onPress={() => onSelect(entry)} className="min-h-11 min-w-0 flex-1 justify-center">
                <Text numberOfLines={1} className="text-base font-bold text-ink">{entry.athlete.name}</Text>
                <Text numberOfLines={1} className="mt-0.5 text-sm text-muted">{entry.win?.label}</Text>
              </Pressable>
              {workout && entry.connected ? (
                <Pressable
                  disabled={busyId !== null}
                  accessibilityRole="button"
                  accessibilityLabel={`Tell ${entry.athlete.name} nice work`}
                  onPress={() => void praise(workout.id)}
                  className="h-11 justify-center rounded-full bg-control px-4 active:opacity-80"
                >
                  <Text className="text-sm font-semibold text-accent">{busyId === workout.id ? "Sending…" : "Nice work"}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}
