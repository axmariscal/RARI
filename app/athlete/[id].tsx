import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { DayView } from "@/components/calendar/DayView";
import { MonthView } from "@/components/calendar/MonthView";
import { ViewSwitcher } from "@/components/calendar/ViewSwitcher";
import { WeekView, type WeekLayout } from "@/components/calendar/WeekView";
import { InviteAthleteModal } from "@/components/roster/InviteAthleteModal";
import { EditWorkoutModal } from "@/components/workout/EditWorkoutModal";
import { MonthlyTemplateModal } from "@/components/workout/MonthlyTemplateModal";
import { WeeklyTemplateModal } from "@/components/workout/WeeklyTemplateModal";
import { useAppData } from "@/lib/AppContext";
import { formatMiles, fromISODate, getMonthDates, getWeekDates, mileageBetween, moveDate, toISODate } from "@/lib/mileage";
import { hasWorkoutPlan } from "@/lib/workout";
import type { ScheduleView, WorkoutActivityType } from "@/types";

export default function AthleteScheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { athletes, workouts, athleteProfile, activeRole, loading, session, demoMode, createAthleteInvite, saveWorkout, removeWorkout, replaceWeekWorkouts, replaceScheduleRange } = useAppData();
  const [view, setView] = useState<ScheduleView>("week");
  const [weekLayout, setWeekLayout] = useState<WeekLayout>("list");
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()));
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [buildingWeek, setBuildingWeek] = useState(false);
  const [buildingMonth, setBuildingMonth] = useState(false);
  const athlete = athletes.find((item) => item.id === id);
  const athleteWorkouts = useMemo(() => workouts.filter((workout) => workout.athlete_id === id), [workouts, id]);
  const weekDates = getWeekDates(selectedDate);
  const monthDates = getMonthDates(selectedDate);
  const visibleWorkouts = athleteWorkouts;
  const plannedWorkoutCount = athleteWorkouts.filter((item) => hasWorkoutPlan(item) && item.activity_type !== "rest").length;

  useEffect(() => {
    if (!loading && !demoMode && !session) router.replace("/");
    if (activeRole === "athlete") router.replace("/");
  }, [activeRole, demoMode, loading, session]);

  if (loading) return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#701A50" /></View>;
  if (!demoMode && !session) return null;
  if (!athlete) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-xl font-bold text-ink">Athlete not found</Text>
        <Pressable onPress={() => router.replace("/")} className="mt-5 rounded-full bg-magenta px-5 py-3"><Text className="font-semibold text-white">Back to roster</Text></Pressable>
      </SafeAreaView>
    );
  }

  const workout = athleteWorkouts.find((item) => item.date === selectedDate);
  const monthLabel = fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const rangeLabel = view === "month"
    ? monthLabel
    : view === "week"
      ? `${fromISODate(weekDates[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${fromISODate(weekDates[6]).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

  const navigateRange = (direction: number) => {
    if (view === "day") setSelectedDate(moveDate(selectedDate, direction));
    if (view === "week") setSelectedDate(moveDate(selectedDate, direction * 7));
    if (view === "month") {
      const date = fromISODate(selectedDate);
      date.setDate(1);
      date.setMonth(date.getMonth() + direction);
      setSelectedDate(toISODate(date));
    }
  };

  const openWorkoutEditor = (date = selectedDate) => {
    setSelectedDate(date);
    setEditing(true);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF7FA", overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} contentContainerClassName="mx-auto w-full max-w-5xl px-5 pb-12 pt-4 sm:px-8 sm:pt-8">
        <View className="flex-row items-center justify-between">
          <Pressable onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }} className="flex-row items-center gap-2 rounded-full border border-[#EBDCE5] bg-white px-4 py-2.5">
            <Text className="text-lg text-magenta">‹</Text>
            <Text className="text-sm font-semibold text-ink">Roster</Text>
          </Pressable>
          <View className="flex-row items-center gap-2">
            <Text className="text-sm font-semibold text-muted">{plannedWorkoutCount} planned {plannedWorkoutCount === 1 ? "activity" : "activities"}</Text>
            {!demoMode && session && !athlete.auth_user_id ? (
              <Pressable onPress={() => setInviting(true)} className="rounded-full bg-magenta px-4 py-2.5">
                <Text className="text-sm font-semibold text-white">Invite athlete</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {demoMode ? (
          <View className="mt-5 rounded-2xl border border-[#F3D5E4] bg-[#FFF0F7] px-4 py-3">
            <Text className="text-xs font-semibold text-magenta">Local demo mode · changes stay on this device</Text>
          </View>
        ) : null}

        <View className="mt-8 flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <View>
            <Text className="text-sm font-semibold uppercase tracking-[2px] text-magenta">Training schedule</Text>
            <Text className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{athlete.name}</Text>
          </View>
          <ViewSwitcher value={view} onChange={setView} />
        </View>

        <View className="mb-5 mt-8 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => navigateRange(-1)} accessibilityLabel="Previous range" className="h-10 w-10 items-center justify-center rounded-full border border-[#EBDCE5] bg-white">
              <Text className="text-xl text-ink">‹</Text>
            </Pressable>
            <Text className="min-w-[150px] text-center text-base font-bold text-ink">{rangeLabel}</Text>
            <Pressable onPress={() => navigateRange(1)} accessibilityLabel="Next range" className="h-10 w-10 items-center justify-center rounded-full border border-[#EBDCE5] bg-white">
              <Text className="text-xl text-ink">›</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => setSelectedDate(toISODate(new Date()))} className="rounded-full px-3 py-2">
            <Text className="text-sm font-semibold text-magenta">Today</Text>
          </Pressable>
        </View>

        {view === "day" ? (
          <DayView
            workout={workout}
            onEdit={() => openWorkoutEditor()}
          />
        ) : null}
        {view === "week" ? (
          <View>
            <Pressable onPress={() => setBuildingWeek(true)} className="mb-4 h-12 flex-row items-center justify-center gap-2 rounded-full bg-magenta">
              <Text className="text-lg text-white">✦</Text>
              <Text className="font-semibold text-white">Build this week from a template</Text>
            </Pressable>
            <WeekView dates={weekDates} workouts={visibleWorkouts} onSelectDate={openWorkoutEditor} layout={weekLayout} onLayoutChange={setWeekLayout} />
          </View>
        ) : null}
        {view === "month" ? (
          <View>
            <Pressable onPress={() => setBuildingMonth(true)} className="mb-4 h-12 flex-row items-center justify-center gap-2 rounded-full bg-magenta">
              <Text className="text-lg text-white">✦</Text>
              <Text className="font-semibold text-white">Build a month from a template</Text>
            </Pressable>
            <MonthView dates={monthDates} workouts={visibleWorkouts} selectedDate={selectedDate} onSelectDate={(date) => { setSelectedDate(date); setView("day"); }} />
            <View className="mt-4 rounded-2xl bg-white px-5 py-4">
              <Text className="text-sm font-medium text-muted">Planned this month</Text>
              <Text className="mt-1 text-2xl font-bold text-ink">{formatMiles(mileageBetween(visibleWorkouts, `${selectedDate.slice(0, 7)}-01`, `${selectedDate.slice(0, 7)}-31`))} <Text className="text-base font-medium text-muted">mi</Text></Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
      <EditWorkoutModal
        visible={editing}
        dateLabel={fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        workout={workout}
        onClose={() => setEditing(false)}
        onSave={(activityType: WorkoutActivityType, miles, notes) => saveWorkout(athlete.id, selectedDate, activityType, miles, notes)}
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
    </SafeAreaView>
  );
}
