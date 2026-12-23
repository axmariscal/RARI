import { Pressable, Text, View } from "react-native";
import { formatMiles } from "@/lib/mileage";
import type { Workout } from "@/types";

interface Props {
  workout: Workout;
  saving: boolean;
  onChangeMiles: (miles: number) => void;
  onEdit: () => void;
  onUndo: () => void;
}

export function RunLogCard({ workout, saving, onChangeMiles, onEdit, onUndo }: Props) {
  const miles = workout.actual_miles;
  return (
    <View className="mb-3 rounded-3xl border border-[#F0E2EA] bg-white p-5">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-base font-bold text-ink">✓ Run complete</Text>
        {/* Without a plan the row only exists as a completed run, so it can't be un-completed. */}
        {workout.planned_miles !== null ? (
          <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel="Undo run complete" onPress={onUndo} className="-my-3 -mr-3 h-11 justify-center px-3">
            <Text className="text-sm font-semibold text-magenta">Undo</Text>
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row items-center justify-between">
        <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel={miles === null ? "Add distance" : `You ran ${formatMiles(miles)} miles. Edit distance`} onPress={onEdit} className="min-h-11 justify-center">
          <Text className="text-sm font-medium text-muted">{miles === null ? "Distance not logged" : "You ran"}</Text>
          <View className="mt-1 flex-row items-baseline gap-2">
            {miles !== null ? <Text className="text-2xl font-bold text-ink">{formatMiles(miles)} mi</Text> : null}
            <Text className="text-sm font-semibold text-magenta">{miles === null ? "Add distance" : "Edit"}</Text>
          </View>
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
                className="h-11 w-11 items-center justify-center rounded-full bg-[#F4E8EF] active:opacity-70"
              >
                <Text className="text-xl font-semibold text-magenta">{step < 0 ? "−" : "+"}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
