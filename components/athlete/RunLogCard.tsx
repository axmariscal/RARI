import { Pressable, Text, View } from "react-native";
import { FinishMark } from "@/components/athlete/FinishMark";
import { RunFeedback, type SaveFeedback } from "@/components/athlete/RunFeedback";
import { RunFacts } from "@/components/schedule/RunFacts";
import { formatMiles } from "@/lib/mileage";
import { getCoachNotes } from "@/lib/runCopy";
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
  onSaveFeedback: SaveFeedback;
}

/** A finished run in the athlete's week: the distance, how it felt and what the coach said. */
export function RunLogCard({ workout, saving, justFinished, highlight, onChangeMiles, onEdit, onSaveFeedback }: Props) {
  const miles = workout.actual_miles;
  const notes = getCoachNotes(workout.notes);
  return (
    <View className="-mx-4 -mb-4">
      {justFinished ? (
        <View className="items-center px-4 pb-4 pt-2">
          <FinishMark animate />
          <Text accessibilityRole="header" className="mt-3 text-2xl font-bold tracking-tight text-ink">
            {miles !== null ? `${formatMiles(miles)} ${miles === 1 ? "mile" : "miles"}, done` : "Run complete"}
          </Text>
        </View>
      ) : null}
      {highlight || notes ? (
        <View className="gap-1 px-4 pb-3">
          {highlight ? <Text className={`text-base font-semibold text-accent ${justFinished ? "text-center" : ""}`}>{highlight}</Text> : null}
          {notes ? <Text className="text-base leading-6 text-muted">{notes}</Text> : null}
        </View>
      ) : null}
      <View className="flex-row items-center justify-between border-t border-line px-4 py-3">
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
      {getRunFacts(workout).length > 1 ? <View className="border-t border-line px-4 py-4"><RunFacts workout={workout} /></View> : null}
      <RunFeedback key={workout.id} workout={workout} onSave={onSaveFeedback} />
    </View>
  );
}
