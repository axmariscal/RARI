import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { WeekCard } from "@/components/schedule/WeekCard";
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
  const schedule = useSchedule(workouts, { locked });
  const { selectedDate, setSelectedDate, today, workout, lockedDay, completed } = schedule;
  return (
    <CalendarScreen workouts={workouts} locked={locked} selectedDate={selectedDate} today={today} onSelectDate={setSelectedDate} onRefresh={onRefresh}>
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
      <WeekCard schedule={schedule} />
    </CalendarScreen>
  );
}
