import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import { getLockedDetail, getLockedTitle } from "@/components/athlete/LockedDay";
import { ComingUp } from "@/components/athlete/ComingUp";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { WeekCard } from "@/components/schedule/WeekCard";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { Tile } from "@/components/ui/Tile";
import { addDays, formatMiles, fromISODate, getWeekDates } from "@/lib/mileage";
import { getGreeting, getMilesAhead, getWeeksOnPlan } from "@/lib/progress";
import { getWorkoutTitle } from "@/lib/workout";
import type { GoalRace, LockedWorkout, Workout } from "@/types";

interface Props {
  name?: string;
  workouts: Workout[];
  locked: LockedWorkout[];
  excusedWeeks: string[];
  race?: GoalRace;
  error: string | null;
  /** Shown above the workout, such as an unconfirmed message. */
  notice?: ReactNode;
  /** Shown at the end of the screen. */
  footer?: ReactNode;
  onSeeProgress: () => void;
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

export function AthleteToday({ name, workouts, locked, excusedWeeks, race, error, notice, footer, onSeeProgress, onRefresh, onUpdateCompletion, onSaveFeedback }: Props) {
  const schedule = useSchedule(workouts, { locked });
  const { today, selectedDate, setSelectedDate, longDate, workout, lockedDay, workoutByDate, completed, planned } = schedule;
  const isToday = selectedDate === today;
  const reply = isToday ? findNewReply(workouts, selectedDate) : undefined;
  const thisWeek = getWeekDates(today);
  const hasHiddenDays = locked.some((item) => thisWeek.includes(item.date));
  const weeksOnPlan = getWeeksOnPlan(workouts, excusedWeeks, today, hasHiddenDays);
  const tomorrowDate = addDays(today, 1);
  const tomorrow = workoutByDate.get(tomorrowDate);
  const tomorrowLocked = locked.find((item) => item.date === tomorrowDate);
  // Once today's run is done the screen turns from what to do to how it's going.
  const finished = isToday && Boolean(workout?.completed_at);
  const nextUp = tomorrow
    ? { value: tomorrow.activity_type === "run" ? `${formatMiles(tomorrow.planned_miles ?? 0)} mi` : tomorrow.activity_type === "rest" ? "Rest" : "Cross-train", detail: tomorrow.activity_type === "run" ? getWorkoutTitle(tomorrow) : tomorrow.activity_type === "rest" ? "Let it sink in" : "No running" }
    : tomorrowLocked ? { value: getLockedTitle(tomorrowLocked), detail: getLockedDetail(tomorrowLocked) } : null;

  return (
    <Screen
      title={isToday ? getGreeting(name, new Date().getHours(), finished) : longDate.split(",")[0]}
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
        week={finished && !hasHiddenDays && planned > 0 ? { completed, planned, ahead: getMilesAhead(workouts, today) } : undefined}
        afterRun={finished && (weeksOnPlan > 0 || nextUp) ? (
          <View className="mb-3 flex-row gap-3">
            {weeksOnPlan > 0 ? <Tile label="On plan" value={`${weeksOnPlan} ${weeksOnPlan === 1 ? "week" : "weeks"}`} detail={weeksOnPlan === 1 ? "Keep it going" : "In a row"} tone="warm" /> : null}
            {nextUp ? <Tile label="Tomorrow" value={nextUp.value} detail={nextUp.detail} tone="cool" /> : null}
          </View>
        ) : undefined}
        onUpdateCompletion={onUpdateCompletion}
        onSaveFeedback={onSaveFeedback}
      />
      <WeekCard schedule={schedule}>
        <Pressable accessibilityRole="button" onPress={onSeeProgress} className="-mb-2 mt-4 min-h-11 flex-row items-center justify-between gap-3 border-t border-line pt-2 active:opacity-70">
          <Text className="text-base font-bold text-ink">{weeksOnPlan > 0 && !finished ? `${weeksOnPlan} ${weeksOnPlan === 1 ? "week" : "weeks"} on plan` : "How far you’ve come"}</Text>
          <Text className="text-sm font-semibold text-accent">Progress ›</Text>
        </Pressable>
      </WeekCard>
      {isToday ? <ComingUp today={today} tomorrow={finished ? undefined : tomorrow} tomorrowLocked={finished ? undefined : tomorrowLocked} race={race} /> : null}
      {isToday ? footer : null}
    </Screen>
  );
}
