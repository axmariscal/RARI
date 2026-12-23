import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import { MonthView } from "@/components/calendar/MonthView";
import { ViewSwitcher } from "@/components/calendar/ViewSwitcher";
import { LogRunModal } from "@/components/workout/LogRunModal";
import { useAppData } from "@/lib/AppContext";
import { addDays, formatMiles, fromISODate, getMonthDates, getWeekDates, mileageBetween, moveDate, toISODate } from "@/lib/mileage";
import { getActivityLabel } from "@/lib/workout";
import type { ScheduleView } from "@/types";

export function AthleteHome() {
  const { athleteProfile, athleteWorkouts, accountRoles, setActiveRole, loading, error, signOut, updateAvatar, updateWorkoutCompletion } = useAppData();
  const [view, setView] = useState<ScheduleView>("day");
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()));
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [loggingRun, setLoggingRun] = useState(false);

  const weekDates = getWeekDates(selectedDate);
  const monthDates = getMonthDates(selectedDate);
  const weeklyTotal = mileageBetween(athleteWorkouts, weekDates[0], weekDates[6]);
  const workoutByDate = new Map(athleteWorkouts.map((workout) => [workout.date, workout]));
  const selectedWorkout = workoutByDate.get(selectedDate);

  if (!athleteProfile || loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#701A50" /></View>;
  }

  const choosePhoto = async () => {
    setPhotoError(null);
    setUploading(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) throw new Error("No photo was selected.");
      await updateAvatar(athleteProfile.id, asset.uri, asset.width, asset.height);
    } catch (caught) {
      setPhotoError(caught instanceof Error ? caught.message : "Unable to update your photo.");
    } finally {
      setUploading(false);
    }
  };

  const navigateRange = (direction: number) => {
    if (view === "day") setSelectedDate(moveDate(selectedDate, direction));
    if (view === "week") setSelectedDate(addDays(selectedDate, direction * 7));
    if (view === "month") {
      const date = fromISODate(selectedDate);
      date.setDate(1);
      date.setMonth(date.getMonth() + direction);
      setSelectedDate(toISODate(date));
    }
  };

  const dateLabel = view === "month"
    ? fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : view === "week"
      ? `${fromISODate(weekDates[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${fromISODate(weekDates[6]).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="mx-auto w-full max-w-5xl px-5 pb-12 pt-5 sm:px-8 sm:pt-8">
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-bold text-ink">rari<Text className="font-medium text-muted"> / athlete</Text></Text>
          <View className="flex-row items-center gap-2">
            {accountRoles.includes("coach") ? (
              <Pressable onPress={() => void setActiveRole("coach").catch((caught: unknown) => setAccountError(caught instanceof Error ? caught.message : "Unable to switch workspace."))} className="rounded-full border border-[#EBDCE5] bg-white px-4 py-2">
                <Text className="text-sm font-semibold text-magenta">Coach workspace</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => {
              setAccountError(null);
              void signOut().catch((caught: unknown) => setAccountError(caught instanceof Error ? caught.message : "Unable to sign out."));
            }} className="rounded-full border border-[#EBDCE5] bg-white px-4 py-2">
              <Text className="text-sm font-semibold text-muted">Sign out</Text>
            </Pressable>
          </View>
        </View>
        {accountError ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-700">{accountError}</Text> : null}

        <View className="mt-8 flex-row items-center gap-4 rounded-3xl border border-[#F0E2EA] bg-white p-5">
          <AthleteAvatar athlete={athleteProfile} className="h-20 w-20" textClassName="text-2xl" />
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-magenta">Your athlete profile</Text>
            <Text numberOfLines={1} className="mt-1 text-2xl font-bold text-ink">{athleteProfile.name}</Text>
            <Pressable disabled={uploading} onPress={() => void choosePhoto()} className="mt-2 self-start">
              <Text className="text-sm font-semibold text-magenta">{uploading ? "Saving photo…" : athleteProfile.avatar_url ? "Change profile photo" : "Add a profile photo"}</Text>
            </Pressable>
          </View>
        </View>
        {photoError || error ? (
          <Text accessibilityRole="alert" className="mt-3 text-sm text-red-700">{photoError ?? error}</Text>
        ) : null}
        <Text className="mt-8 text-3xl font-bold text-ink">Your training</Text>
        <Text className="mt-1 text-sm text-muted">Your coach's planned activities and notes.</Text>

        <View className="mt-6 flex-row justify-between gap-3 sm:items-center">
          <ViewSwitcher value={view} onChange={setView} />
          <Pressable onPress={() => setSelectedDate(toISODate(new Date()))} className="rounded-full px-3 py-2">
            <Text className="text-sm font-semibold text-magenta">Today</Text>
          </Pressable>
        </View>
        <View className="mb-4 mt-4 flex-row items-center justify-between">
          <Pressable onPress={() => navigateRange(-1)} accessibilityLabel="Previous range" className="h-10 w-10 items-center justify-center rounded-full border border-[#EBDCE5] bg-white">
            <Text className="text-xl text-ink">‹</Text>
          </Pressable>
          <Text className="text-base font-bold text-ink">{dateLabel}</Text>
          <Pressable onPress={() => navigateRange(1)} accessibilityLabel="Next range" className="h-10 w-10 items-center justify-center rounded-full border border-[#EBDCE5] bg-white">
            <Text className="text-xl text-ink">›</Text>
          </Pressable>
        </View>

        {view === "week" ? (
          <>
            <View className="mb-4 rounded-3xl bg-magenta px-5 py-5">
              <Text className="text-sm font-medium text-white/75">Planned this week</Text>
              <Text className="mt-1 text-3xl font-bold text-white">{formatMiles(weeklyTotal)} <Text className="text-base font-medium text-white/75">mi</Text></Text>
            </View>
            <View className="gap-2">
              {weekDates.map((date) => {
                const workout = workoutByDate.get(date);
                const dateValue = fromISODate(date);
                return (
                  <View key={date} className="flex-row items-center gap-4 rounded-2xl border border-[#F0E2EA] bg-white p-4">
                    <View className="w-14">
                      <Text className="text-xs font-semibold uppercase text-muted">{dateValue.toLocaleDateString(undefined, { weekday: "short" })}</Text>
                      <Text className="mt-1 text-lg font-bold text-ink">{dateValue.getDate()}</Text>
                    </View>
                    <View className="h-10 w-px bg-[#F0E2EA]" />
                    <View className="min-w-0 flex-1">
                      {workout ? (
                        <>
                          <Text className="font-bold text-ink">
                            {workout.activity_type === "run"
                              ? workout.planned_miles === null
                                ? "Completed run"
                                : `${formatMiles(workout.planned_miles)} miles`
                              : getActivityLabel(workout.activity_type)}
                          </Text>
                          {workout.completed_at ? (
                            <Text className="mt-1 text-xs font-semibold text-magenta">
                              Complete{workout.actual_miles !== null ? ` · ${formatMiles(workout.actual_miles)} actual mi` : ""}
                            </Text>
                          ) : null}
                          <Text numberOfLines={2} className="mt-1 text-sm leading-5 text-muted">{workout.notes || "No notes added yet."}</Text>
                        </>
                      ) : <Text className="text-sm font-medium text-muted">No workout planned</Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        {view === "day" ? (
          <View className="min-h-[240px] rounded-3xl border border-[#F0E2EA] bg-white p-6">
            {selectedWorkout ? (
              <>
                <Text className="text-sm font-semibold uppercase tracking-wide text-muted">
                  {selectedWorkout.completed_at ? "Completed run" : getActivityLabel(selectedWorkout.activity_type)}
                </Text>
                {selectedWorkout.planned_miles !== null ? (
                  <Text className="mt-2 text-xl font-bold text-ink">{formatMiles(selectedWorkout.planned_miles)} planned miles</Text>
                ) : null}
                {selectedWorkout.actual_miles !== null ? (
                  <Text className="mt-2 text-sm font-semibold text-magenta">{formatMiles(selectedWorkout.actual_miles)} actual miles</Text>
                ) : null}
                <Text className="mt-4 text-base leading-7 text-ink">{selectedWorkout.notes || "No notes added yet."}</Text>
                {selectedWorkout.activity_type === "run" && (selectedWorkout.planned_miles !== null || selectedWorkout.completed_at !== null) ? (
                  <Pressable onPress={() => setLoggingRun(true)} className="mt-6 h-12 items-center justify-center rounded-full bg-magenta">
                    <Text className="font-semibold text-white">{selectedWorkout.completed_at ? "Update run log" : "Mark run complete"}</Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <View className="flex-1 items-center justify-center py-10">
                <Text className="text-lg font-bold text-ink">Nothing planned yet</Text>
                <Text className="mt-2 text-sm text-muted">This day is open; ask your coach if you’re unsure what to do.</Text>
              </View>
            )}
          </View>
        ) : null}

        {view === "month" ? (
          <>
            <MonthView
              dates={monthDates}
              workouts={athleteWorkouts}
              selectedDate={selectedDate}
              onSelectDate={(date) => { setSelectedDate(date); setView("day"); }}
            />
            <View className="mt-4 rounded-2xl bg-white px-5 py-4">
              <Text className="text-sm font-medium text-muted">Planned this month</Text>
              <Text className="mt-1 text-2xl font-bold text-ink">
                {formatMiles(mileageBetween(athleteWorkouts, `${selectedDate.slice(0, 7)}-01`, `${selectedDate.slice(0, 7)}-31`))}
                <Text className="text-base font-medium text-muted"> mi</Text>
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
      {selectedWorkout?.activity_type === "run" ? (
        <LogRunModal
          visible={loggingRun}
          workout={selectedWorkout}
          onClose={() => setLoggingRun(false)}
          onSave={(completed, actualMiles) => updateWorkoutCompletion(selectedWorkout.id, completed, actualMiles)}
        />
      ) : null}
    </SafeAreaView>
  );
}
