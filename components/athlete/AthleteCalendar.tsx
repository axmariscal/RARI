import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { useSchedule } from "@/components/schedule/useSchedule";
import { WeekList } from "@/components/schedule/WeekList";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import type { LockedWorkout, Workout } from "@/types";

interface Props {
  workouts: Workout[];
  locked: LockedWorkout[];
  error: string | null;
  onRefresh?: () => Promise<void>;
  onUpdateCompletion: UpdateCompletion;
  onSaveFeedback: SaveFeedback;
}

export function AthleteCalendar({ workouts, locked, error, onRefresh, onUpdateCompletion, onSaveFeedback }: Props) {
  const schedule = useSchedule(workouts, { locked });
  const { selectedDate, setSelectedDate, today, workout, lockedDay, completed, progress, weekTitle } = schedule;
  return (
    <CalendarScreen workouts={workouts} locked={locked} selectedDate={selectedDate} today={today} onSelectDate={setSelectedDate} onRefresh={onRefresh} startFolded weekTitle={weekTitle} weekDetail={progress === "Nothing planned" ? undefined : progress}>
      <ErrorNotice message={error} />
      <WeekList schedule={schedule}>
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
      </WeekList>
    </CalendarScreen>
  );
}
