import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { WeekBars } from "@/components/schedule/WeekBars";
import type { Schedule } from "@/components/schedule/useSchedule";

interface Props {
  schedule: Schedule;
  /** Shown under the bars. */
  children?: ReactNode;
}

/** The selected week's miles, one bar a day. */
export function WeekCard({ schedule: { weekTitle, progress, weekDates, workoutByDate, selectedDate, setSelectedDate }, children }: Props) {
  return (
    <View className="mt-3 rounded-3xl border border-line bg-surface p-5">
      <View className="mb-2 flex-row justify-between">
        <Text className="text-sm font-semibold text-ink">{weekTitle}</Text>
        <Text className="text-sm font-semibold text-ink">{progress}</Text>
      </View>
      <WeekBars dates={weekDates} workoutByDate={workoutByDate} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      {children}
    </View>
  );
}
