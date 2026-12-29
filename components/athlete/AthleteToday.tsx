import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import { ComingUp } from "@/components/athlete/ComingUp";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { WeekCard } from "@/components/schedule/WeekCard";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { addDays, fromISODate, getWeekDates } from "@/lib/mileage";
import { getWeeksOnPlan } from "@/lib/progress";
import type { GoalRace, LockedWorkout, Workout } from "@/types";

interface Props {
  workouts: Workout[];
  locked: LockedWorkout[];
  excusedWeeks: string[];
  race?: GoalRace;
  error: string | null;
  /** Shown above the workout, such as an unconfirmed message. */
  notice?: ReactNode;
  /** Shown at the end of the screen. */
  footer?: ReactNode;
  onRefresh?: () => Promise<void>;
  onUpdateCompletion: UpdateCompletion;
  onSaveFeedback: SaveFeedback;
}

/** The newest thing the coach said about a run in the last two days, unless that run is already on screen. */
function findNewReply(workouts: Workout[], selectedDate: string): Workout | undefined {
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
  return workouts
    .filter((workout) => workout.coach_reply && workout.coach_replied_at && new Date(workout.coach_replied_at).toISOString() > since)
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((workout) => workout.date !== selectedDate);
}

export function AthleteToday({ workouts, locked, excusedWeeks, race, error, notice, footer, onRefresh, onUpdateCompletion, onSaveFeedback }: Props) {
  const schedule = useSchedule(workouts, { locked });
  const { today, selectedDate, setSelectedDate, longDate, workout, lockedDay, workoutByDate, completed } = schedule;
  const isToday = selectedDate === today;
  const reply = isToday ? findNewReply(workouts, selectedDate) : undefined;
  const thisWeek = getWeekDates(today);
  const weeksOnPlan = getWeeksOnPlan(workouts, excusedWeeks, today, locked.some((item) => thisWeek.includes(item.date)));
  const tomorrow = addDays(today, 1);

  return (
    <Screen
      title={isToday ? "Today" : longDate.split(",")[0]}
      subtitle={longDate}
      trailing={isToday ? undefined : <HeaderButton label="Today" accessibilityLabel="Back to today" onPress={() => setSelectedDate(today)} />}
      onRefresh={onRefresh}
    >
      <ErrorNotice message={error} />
      {notice ? <View className="mb-3">{notice}</View> : null}
      {reply ? (
        <View className="mb-3 rounded-3xl bg-accent-soft p-5">
          <Text className="text-sm font-semibold text-accent">Your coach, on {fromISODate(reply.date).toLocaleDateString(undefined, { weekday: "long" })}’s run</Text>
          <Text className="mt-1 text-base leading-6 text-ink">{reply.coach_reply}</Text>
        </View>
      ) : null}
      <AthleteDay
        date={selectedDate}
        today={today}
        workout={workout}
        locked={lockedDay}
        workouts={workouts}
        lockedDates={locked.map((item) => item.date)}
        milesThisWeek={completed}
        onUpdateCompletion={onUpdateCompletion}
        onSaveFeedback={onSaveFeedback}
      />
      <WeekCard schedule={schedule}>
        {weeksOnPlan > 0 ? (
          <View className="mt-4 flex-row items-center justify-between border-t border-line pt-4">
            <Text className="text-sm text-muted">Weeks on plan</Text>
            <Text className="text-base font-bold text-accent">{weeksOnPlan === 1 ? "1 week" : `${weeksOnPlan} in a row`}</Text>
          </View>
        ) : null}
      </WeekCard>
      {isToday ? <ComingUp today={today} tomorrow={workoutByDate.get(tomorrow)} tomorrowLocked={locked.find((item) => item.date === tomorrow)} race={race} /> : null}
      {isToday ? footer : null}
    </Screen>
  );
}
