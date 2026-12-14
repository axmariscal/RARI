import { Pressable, Text, View } from "react-native";
import type { Workout } from "@/types";
import { formatMiles } from "@/lib/mileage";

interface Props {
  date: string;
  workout?: Workout;
  onPrevious: () => void;
  onNext: () => void;
  onEdit: () => void;
}

export function DayView({ date, workout, onPrevious, onNext, onEdit }: Props) {
  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  return (
    <View>
      <View className="mb-4 flex-row items-center justify-between">
        <Pressable accessibilityLabel="Previous day" onPress={onPrevious} className="h-11 w-11 items-center justify-center rounded-full border border-[#E1E5DD] bg-white">
          <Text className="text-xl text-ink">‹</Text>
        </Pressable>
        <View className="items-center">
          <Text className="text-lg font-bold text-ink">{dateLabel}</Text>
          {workout ? <Text className="mt-1 text-sm font-semibold text-forest">{formatMiles(workout.planned_miles)} planned miles</Text> : null}
        </View>
        <Pressable accessibilityLabel="Next day" onPress={onNext} className="h-11 w-11 items-center justify-center rounded-full border border-[#E1E5DD] bg-white">
          <Text className="text-xl text-ink">›</Text>
        </Pressable>
      </View>
      <View className="min-h-[280px] rounded-3xl border border-[#E6E9E1] bg-white p-6">
        {workout ? (
          <>
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-semibold uppercase tracking-wide text-muted">Workout notes</Text>
              <View className="rounded-full bg-lime/50 px-3 py-1.5">
                <Text className="text-sm font-bold text-forest">{formatMiles(workout.planned_miles)} mi</Text>
              </View>
            </View>
            <Text className="mt-5 text-base leading-7 text-ink">{workout.notes || "No notes added yet."}</Text>
          </>
        ) : (
          <View className="flex-1 items-center justify-center py-10">
            <View className="mb-4 h-14 w-14 items-center justify-center rounded-full bg-canvas">
              <Text className="text-2xl text-forest">＋</Text>
            </View>
            <Text className="text-lg font-bold text-ink">Nothing planned yet</Text>
            <Text className="mt-2 max-w-xs text-center text-sm leading-5 text-muted">Add a run or leave this day open for recovery.</Text>
          </View>
        )}
        <Pressable onPress={onEdit} className="mt-auto h-12 items-center justify-center rounded-full bg-forest">
          <Text className="font-semibold text-white">{workout ? "Edit workout" : "Plan a workout"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
