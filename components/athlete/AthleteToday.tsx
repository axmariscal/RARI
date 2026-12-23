import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import { WeekBars } from "@/components/schedule/WeekBars";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { formatMiles } from "@/lib/mileage";
import type { Workout } from "@/types";

interface Props {
  workouts: Workout[];
  error: string | null;
  /** Shown above the workout, such as an unconfirmed message. */
  notice?: ReactNode;
  onRefresh?: () => Promise<void>;
  onUpdateCompletion: UpdateCompletion;
}

export function AthleteToday({ workouts, error, notice, onRefresh, onUpdateCompletion }: Props) {
  const { today, selectedDate, setSelectedDate, longDate, workout, workoutByDate, weekDates, week } = useSchedule(workouts, "day");
  const isToday = selectedDate === today;

  return (
    <Screen
      title={isToday ? "Today" : longDate.split(",")[0]}
      subtitle={longDate}
      trailing={isToday ? undefined : <HeaderButton label="Today" accessibilityLabel="Back to today" onPress={() => setSelectedDate(today)} />}
      onRefresh={onRefresh}
    >
      <ErrorNotice message={error} />
      {notice ? <View className="mb-3">{notice}</View> : null}
      <AthleteDay date={selectedDate} today={today} workout={workout} onUpdateCompletion={onUpdateCompletion} />
      <View className="mt-3 rounded-3xl border border-[#F0E2EA] bg-white p-5">
        <View className="mb-2 flex-row justify-between">
          <Text className="text-sm font-semibold text-ink">This week</Text>
          <Text className="text-sm font-semibold text-ink">{formatMiles(week.completed)} of {formatMiles(week.planned)} mi</Text>
        </View>
        <WeekBars dates={weekDates} workoutByDate={workoutByDate} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      </View>
    </Screen>
  );
}
