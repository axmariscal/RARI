import { Pressable, Text, View } from "react-native";
import { FinishMark } from "@/components/athlete/FinishMark";
import { RunFeedback, type SaveFeedback } from "@/components/athlete/RunFeedback";
import { RunFacts } from "@/components/schedule/RunFacts";
import { formatMiles } from "@/lib/mileage";
import { getRunFacts } from "@/lib/runFacts";
import type { Workout } from "@/types";

interface Props {
  workout: Workout;
  saving: boolean;
  /** True right after the athlete finishes the run. */
  justFinished: boolean;
  /** Something encouraging and true about this run. */
  highlight: string | null;
  onChangeMiles: (miles: number) => void;
  onEdit: () => void;
  onUndo: () => void;
  onSaveFeedback: SaveFeedback;
}

export function RunLogCard({ workout, saving, justFinished, highlight, onChangeMiles, onEdit, onUndo, onSaveFeedback }: Props) {
  const miles = workout.actual_miles;
  const title = miles !== null ? `${formatMiles(miles)} ${miles === 1 ? "mile" : "miles"}, done` : "Run complete";
  return (
    <View className="mb-3 overflow-hidden rounded-3xl border border-line bg-surface">
      <View className="border-b border-line">
        <View className="items-center px-5 pb-5 pt-6">
          <FinishMark animate={justFinished} />
          <Text accessibilityRole="header" className="mt-3 text-2xl font-bold tracking-tight text-ink">{title}</Text>
          {highlight ? <Text className="mt-1 text-center text-base text-muted">{highlight}</Text> : null}
        </View>
        {/* Without a plan the row only exists as a completed run, so it can't be un-completed. */}
        {workout.planned_miles !== null ? (
          <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel="Undo run complete" onPress={onUndo} className="absolute right-1 top-1 h-11 justify-center px-4">
            <Text className="text-sm font-semibold text-accent">Undo</Text>
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row items-center justify-between px-5 py-4">
        <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel={miles === null ? "Add run details" : `You ran ${formatMiles(miles)} miles. Edit run details`} onPress={onEdit} className="min-h-11 justify-center">
          <Text className="text-base text-ink">
            {miles === null ? "Distance not logged  " : `You ran ${formatMiles(miles)} mi  `}
            <Text className="text-sm font-semibold text-accent">{miles === null ? "Add" : "Edit"}</Text>
          </Text>
        </Pressable>
        {miles !== null ? (
          <View className="flex-row gap-2">
            {[-0.5, 0.5].map((step) => (
              <Pressable
                key={step}
                disabled={saving}
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                accessibilityLabel={step < 0 ? "Remove half a mile" : "Add half a mile"}
                onPress={() => onChangeMiles(Math.max(0, miles + step))}
                className="h-11 w-11 items-center justify-center rounded-full bg-control active:opacity-70"
              >
                <Text className="text-xl font-semibold text-accent">{step < 0 ? "−" : "+"}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      {getRunFacts(workout).length > 1 ? <View className="border-t border-line px-5 py-4"><RunFacts workout={workout} /></View> : null}
      <RunFeedback key={workout.id} workout={workout} onSave={onSaveFeedback} />
    </View>
  );
}
