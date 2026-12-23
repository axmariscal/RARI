import { AthleteDay, type UpdateCompletion } from "@/components/athlete/AthleteDay";
import { MonthView } from "@/components/calendar/MonthView";
import { ScheduleToolbar } from "@/components/schedule/ScheduleToolbar";
import { WeekList } from "@/components/schedule/WeekList";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Screen } from "@/components/ui/Screen";
import { getMonthDates } from "@/lib/mileage";
import type { Workout } from "@/types";

interface Props {
  workouts: Workout[];
  error: string | null;
  onRefresh?: () => Promise<void>;
  onUpdateCompletion: UpdateCompletion;
}

export function AthleteCalendar({ workouts, error, onRefresh, onUpdateCompletion }: Props) {
  const schedule = useSchedule(workouts, "week");
  const { view, selectedDate, today, workout, openDay, summary } = schedule;
  return (
    <Screen title="Calendar" subtitle={summary} toolbar={<ScheduleToolbar schedule={schedule} />} onRefresh={onRefresh}>
      <ErrorNotice message={error} />
      {view === "day" ? <AthleteDay date={selectedDate} today={today} workout={workout} onUpdateCompletion={onUpdateCompletion} /> : null}
      {view === "week" ? <WeekList schedule={schedule} onSelectDate={openDay} /> : null}
      {view === "month" ? <MonthView dates={getMonthDates(selectedDate)} workouts={workouts} selectedDate={selectedDate} onSelectDate={openDay} /> : null}
    </Screen>
  );
}
