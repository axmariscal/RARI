import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { MonthView } from "@/components/calendar/MonthView";
import { InviteAthleteModal } from "@/components/roster/InviteAthleteModal";
import { ScheduleToolbar } from "@/components/schedule/ScheduleToolbar";
import { WeekList } from "@/components/schedule/WeekList";
import { WorkoutSummary } from "@/components/schedule/WorkoutSummary";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { EditWorkoutModal } from "@/components/workout/EditWorkoutModal";
import { MonthlyTemplateModal } from "@/components/workout/MonthlyTemplateModal";
import { WeeklyTemplateModal } from "@/components/workout/WeeklyTemplateModal";
import { useAppData } from "@/lib/AppContext";
import { formatMiles, fromISODate, getMonthDates } from "@/lib/mileage";
import { hasWorkoutPlan } from "@/lib/workout";
import type { Athlete } from "@/types";

interface Props {
  athlete: Athlete;
  onBack: () => void;
}

export function CoachSchedule({ athlete, onBack }: Props) {
  const { workouts, error, session, demoMode, createAthleteInvite, saveWorkout, removeWorkout, replaceWeekWorkouts, replaceScheduleRange, refresh } = useAppData();
  const { width } = useWindowDimensions();
  const athleteWorkouts = workouts.filter((workout) => workout.athlete_id === athlete.id);
  const schedule = useSchedule(athleteWorkouts, "week");
  const { view, selectedDate, setSelectedDate, workout, weekDates } = schedule;
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [buildingWeek, setBuildingWeek] = useState(false);
  const [buildingMonth, setBuildingMonth] = useState(false);
  const firstName = athlete.name.split(/\s+/)[0];
  const planned = workout !== undefined && hasWorkoutPlan(workout);

  return (
    <>
      <Screen
        wide
        title={athlete.name}
        subtitle={schedule.summary}
        leading={<HeaderButton symbol label="‹" accessibilityLabel="Go back" onPress={onBack} />}
        trailing={view !== "day" ? (
          <HeaderButton
            label="Use template"
            accessibilityLabel={`Build this ${view} from a template`}
            onPress={() => (view === "month" ? setBuildingMonth(true) : setBuildingWeek(true))}
          />
        ) : undefined}
        toolbar={<ScheduleToolbar schedule={schedule} />}
        onRefresh={refresh}
      >
        <ErrorNotice message={error} />
        {!demoMode && session && !athlete.auth_user_id ? (
          <View className="mb-3 flex-row items-center gap-4 rounded-2xl border border-[#F0E2EA] bg-white p-4">
            <View className="min-w-0 flex-1">
              <Text className="font-bold text-ink">{firstName} isn’t connected yet</Text>
              <Text className="mt-0.5 text-sm leading-5 text-muted">Invite them to see this plan and log their runs.</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Invite ${athlete.name}`} onPress={() => setInviting(true)} className="h-11 justify-center rounded-full bg-[#F4E8EF] px-5 active:opacity-80">
              <Text className="text-sm font-semibold text-magenta">Invite</Text>
            </Pressable>
          </View>
        ) : null}

        {view === "day" ? (
          <>
            {workout?.completed_at ? (
              <View className="mb-3 flex-row items-center justify-between rounded-3xl border border-[#F0E2EA] bg-white p-5">
                <Text className="text-base font-bold text-ink">✓ Run complete</Text>
                <Text className={workout.actual_miles !== null ? "text-xl font-bold text-ink" : "text-sm text-muted"}>
                  {workout.actual_miles !== null ? `${formatMiles(workout.actual_miles)} mi` : "Distance not logged"}
                </Text>
              </View>
            ) : null}
            <WorkoutSummary
              workout={workout}
              emptyMessage="This day is open. Plan a run, rest day or cross-training session."
              action={<PrimaryButton label={planned ? "Edit workout" : "Plan this day"} onPress={() => setEditing(true)} />}
            />
          </>
        ) : null}
        {view === "week" ? (
          <WeekList
            schedule={schedule}
            columns={width >= 1000}
            emptyLabel="Plan this day"
            onSelectDate={(date) => { setSelectedDate(date); setEditing(true); }}
          />
        ) : null}
        {view === "month" ? (
          <MonthView dates={getMonthDates(selectedDate)} workouts={athleteWorkouts} selectedDate={selectedDate} onSelectDate={schedule.openDay} />
        ) : null}
      </Screen>

      <EditWorkoutModal
        visible={editing}
        dateLabel={fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        workout={workout}
        onClose={() => setEditing(false)}
        onSave={(activityType, miles, notes) => saveWorkout(athlete.id, selectedDate, activityType, miles, notes)}
        onRemove={() => removeWorkout(athlete.id, selectedDate)}
      />
      <WeeklyTemplateModal
        visible={buildingWeek}
        athleteId={athlete.id}
        weekStart={weekDates[0]}
        onClose={() => setBuildingWeek(false)}
        onApply={(plannedWorkouts) => replaceWeekWorkouts(athlete.id, weekDates[0], plannedWorkouts)}
      />
      <MonthlyTemplateModal
        visible={buildingMonth}
        athleteId={athlete.id}
        selectedDate={selectedDate}
        onClose={() => setBuildingMonth(false)}
        onApply={(rangeStart, rangeEnd, plannedWorkouts) => replaceScheduleRange(athlete.id, rangeStart, rangeEnd, plannedWorkouts)}
      />
      <InviteAthleteModal
        visible={inviting}
        athleteName={athlete.name}
        onClose={() => setInviting(false)}
        onCreate={() => createAthleteInvite(athlete.id)}
      />
    </>
  );
}
