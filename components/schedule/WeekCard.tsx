import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { WeekSquares } from "@/components/schedule/WeekSquares";
import type { Schedule } from "@/components/schedule/useSchedule";

interface Props {
  schedule: Schedule;
  /** Shown under the days. */
  children?: ReactNode;
}

/** The selected week's miles, one square a day. */
export function WeekCard({ schedule: { today, locked, weekTitle, progress, weekDates, workoutByDate, selectedDate, setSelectedDate }, children }: Props) {
  return (
    <View className="mt-3 rounded-3xl border border-line bg-surface p-5">
      <View className="mb-3 flex-row justify-between">
        <Text className="text-sm font-semibold text-ink">{weekTitle}</Text>
        <Text className="text-sm font-semibold text-ink">{progress}</Text>
      </View>
      <WeekSquares dates={weekDates} today={today} locked={locked} workoutByDate={workoutByDate} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      {children}
    </View>
  );
}
