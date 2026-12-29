import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { useSchedule } from "@/components/schedule/useSchedule";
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
  const { selectedDate, setSelectedDate, today, workout, lockedDay, completed, progress, weekTitle } = useSchedule(workouts, { locked });
  return (
    <CalendarScreen workouts={workouts} locked={locked} selectedDate={selectedDate} today={today} onSelectDate={setSelectedDate} onRefresh={onRefresh} startFolded dayDetail={progress === "Nothing planned" ? undefined : `${progress} ${weekTitle === "This week" ? "this week" : "that week"}`}>
      <ErrorNotice message={error} />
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
    </CalendarScreen>
  );
}
