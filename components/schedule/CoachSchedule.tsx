import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { CoachReportCard } from "@/components/schedule/CoachReportCard";
import { CoachRunCard } from "@/components/schedule/CoachRunCard";
import { InviteAthleteModal } from "@/components/roster/InviteAthleteModal";
import { TemplateChoice } from "@/components/schedule/TemplateChoice";
import { DayNotes } from "@/components/schedule/DayNotes";
import { WeekList } from "@/components/schedule/WeekList";
import { formatWeekRange, useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { EditWorkoutModal } from "@/components/workout/EditWorkoutModal";
import { MonthlyTemplateModal } from "@/components/workout/MonthlyTemplateModal";
import { WeeklyTemplateModal } from "@/components/workout/WeeklyTemplateModal";
import { useAppData } from "@/lib/AppContext";
import { fromISODate } from "@/lib/mileage";
import { formatMoment, getRelease, isReleased } from "@/lib/release";
import { getCoachNotes } from "@/lib/runCopy";
import { useTeam } from "@/lib/TeamContext";
import { hasWorkoutPlan } from "@/lib/workout";
import type { Athlete } from "@/types";

interface Props {
  athlete: Athlete;
  /** The day to open on. Defaults to today. */
  initialDate?: string;
  onBack: () => void;
}

export function CoachSchedule({ athlete, initialDate, onBack }: Props) {
  const { workouts, error, session, demoMode, createAthleteInvite, saveWorkout, removeWorkout, replaceWeekWorkouts, replaceScheduleRange, replyToRun, refresh } = useAppData();
  const { settings, reports, passes, acknowledgeReport, setWeekExcused, refresh: refreshTeam } = useTeam();
  const athleteWorkouts = useMemo(() => workouts.filter((workout) => workout.athlete_id === athlete.id), [athlete.id, workouts]);
  const schedule = useSchedule(athleteWorkouts, { initialDate });
  const { selectedDate, setSelectedDate, workout, weekDates } = schedule;
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [choosingTemplate, setChoosingTemplate] = useState(false);
  const [buildingWeek, setBuildingWeek] = useState(false);
  const [buildingMonth, setBuildingMonth] = useState(false);
  const firstName = athlete.name.split(/\s+/)[0];
  const weekStart = weekDates[0];
  const report = reports.find((item) => item.athlete_id === athlete.id);
  const excuseCard = (
    <CoachReportCard
      firstName={firstName}
      report={report}
      weekLabel={schedule.weekTitle === "This week" ? "this week" : `week of ${formatWeekRange(weekDates).split(" – ")[0]}`}
      excused={passes.some((pass) => pass.athlete_id === athlete.id && pass.week_start === weekStart)}
      onAcknowledge={acknowledgeReport}
      onExcuse={(excused) => setWeekExcused(athlete.id, weekStart, excused)}
    />
  );
  const now = new Date();
  const release = workout && !isReleased(workout, settings, now) ? getRelease(workout, settings) : null;
  const planned = workout !== undefined && hasWorkoutPlan(workout);

  return (
    <>
      <CalendarScreen
        bar={{
          title: athlete.name,
          leading: <HeaderButton symbol label="‹" accessibilityLabel="Go back" onPress={onBack} />,
          trailing: <HeaderButton label="Template" accessibilityLabel="Plan with a template" onPress={() => setChoosingTemplate(true)} />
        }}
        workouts={athleteWorkouts}
        selectedDate={selectedDate}
        today={schedule.today}
        onSelectDate={setSelectedDate}
        weekTitle={schedule.weekTitle}
        weekDetail={schedule.progress}
        onRefresh={refresh ? async () => { await Promise.all([refresh(), refreshTeam()]); } : undefined}
      >
        <ErrorNotice message={error} />
        {!demoMode && session && !athlete.auth_user_id ? (
          <View className="mb-3 flex-row items-center gap-4 rounded-2xl border border-line bg-surface p-4">
            <View className="min-w-0 flex-1">
              <Text className="font-bold text-ink">{firstName} isn’t connected yet</Text>
              <Text className="mt-0.5 text-sm leading-5 text-muted">Invite them to see this plan and log their runs.</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Invite ${athlete.name}`} onPress={() => setInviting(true)} className="h-11 justify-center rounded-full bg-control px-5 active:opacity-80">
              <Text className="text-sm font-semibold text-accent">Invite</Text>
            </Pressable>
          </View>
        ) : null}

        {report ? excuseCard : null}
        <WeekList schedule={schedule}>
          {workout?.completed_at ? <CoachRunCard key={workout.id} workout={workout} firstName={firstName} onReply={replyToRun} /> : null}
          <DayNotes
            notes={workout ? getCoachNotes(workout.notes) : ""}
            empty={!workout ? "This day is open. Plan a run, rest day or cross-training session." : workout.activity_type === "rest" ? "A day off." : "No notes yet."}
          >
            <Pressable accessibilityRole="button" onPress={() => setEditing(true)} className={`h-12 items-center justify-center rounded-full px-6 active:opacity-80 ${planned ? "bg-accent-soft" : "bg-primary"}`}>
              <Text className={`text-base font-semibold ${planned ? "text-accent" : "text-white"}`}>{planned ? "Edit workout" : "Plan this day"}</Text>
            </Pressable>
          </DayNotes>
          {release ? (
            <Text className="mt-3 text-center text-sm text-muted">
              {release instanceof Date ? `${firstName} can see this at ${formatMoment(release, now)}` : `Hidden from ${firstName} until you release it`}
            </Text>
          ) : null}
        </WeekList>
        {report ? null : excuseCard}
      </CalendarScreen>

      <EditWorkoutModal
        visible={editing}
        dateLabel={fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        workout={workout}
        settings={settings}
        onClose={() => setEditing(false)}
        onSave={(activityType, miles, notes, release) => saveWorkout(athlete.id, selectedDate, activityType, miles, notes, release)}
        onRemove={() => removeWorkout(athlete.id, selectedDate)}
      />
      <TemplateChoice
        visible={choosingTemplate}
        weekLabel={formatWeekRange(weekDates)}
        monthLabel={fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        onClose={() => setChoosingTemplate(false)}
        onWeek={() => setBuildingWeek(true)}
        onMonth={() => setBuildingMonth(true)}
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
