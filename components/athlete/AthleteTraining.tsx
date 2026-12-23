import { useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RunLogCard } from "@/components/athlete/RunLogCard";
import { WeekBars } from "@/components/athlete/WeekBars";
import { MonthView } from "@/components/calendar/MonthView";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LogRunModal } from "@/components/workout/LogRunModal";
import { addDays, formatMiles, fromISODate, getMonthDates, getWeekDates, sumMileage, toISODate } from "@/lib/mileage";
import { getCompletedMiles, getWorkoutTitle } from "@/lib/workout";
import type { Athlete, ScheduleView, Workout } from "@/types";

const views: ScheduleView[] = ["day", "week", "month"];
const heroGradient = "linear-gradient(155deg, #2B1424 0%, #701A50 58%, #B81D62 100%)";

interface Props {
  athlete: Athlete;
  workouts: Workout[];
  error: string | null;
  onOpenAccount: () => void;
  onUpdateCompletion: (workoutId: string, completed: boolean, actualMiles: number | null) => Promise<void>;
}

function summarize(workouts: Workout[]) {
  return {
    planned: sumMileage(workouts),
    completed: workouts.reduce((total, workout) => total + getCompletedMiles(workout), 0),
    runs: workouts.filter((workout) => workout.activity_type === "run" && workout.planned_miles !== null).length
  };
}

// First line of the notes, minus a template label already shown as the title.
function firstNoteLine(workout: Workout): string {
  const line = workout.notes.split("\n")[0].replace(`${getWorkoutTitle(workout)} · `, "");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

function shortDate(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getWeekTitle(monday: string, today: string): string {
  const thisMonday = getWeekDates(today)[0];
  if (monday === thisMonday) return "This week";
  if (monday === addDays(thisMonday, -7)) return "Last week";
  if (monday === addDays(thisMonday, 7)) return "Next week";
  return `Week of ${shortDate(monday)}`;
}

export function AthleteTraining({ athlete, workouts, error, onOpenAccount, onUpdateCompletion }: Props) {
  const insets = useSafeAreaInsets();
  const today = toISODate(new Date());
  const [view, setView] = useState<ScheduleView>("day");
  const [selectedDate, setSelectedDate] = useState(today);
  const [heroHeight, setHeroHeight] = useState(0);
  const [pastHero, setPastHero] = useState(false);
  const [editingLog, setEditingLog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const workoutByDate = new Map(workouts.map((workout) => [workout.date, workout]));
  const workout = workoutByDate.get(selectedDate);
  const weekDates = getWeekDates(selectedDate);
  const week = summarize(workouts.filter((item) => item.date >= weekDates[0] && item.date <= weekDates[6]));
  const month = summarize(workouts.filter((item) => item.date.slice(0, 7) === selectedDate.slice(0, 7)));
  const range = view === "month" ? month : week;
  const canComplete = view === "day" && workout?.activity_type === "run" && !workout.completed_at && selectedDate <= today;

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setSaveError(null);
  };
  const openDay = (date: string) => {
    selectDate(date);
    setView("day");
  };
  const navigate = (direction: number) => {
    if (view === "month") {
      const date = fromISODate(selectedDate);
      date.setDate(1);
      date.setMonth(date.getMonth() + direction);
      selectDate(toISODate(date));
      return;
    }
    selectDate(addDays(selectedDate, direction * (view === "week" ? 7 : 1)));
  };
  const updateCompletion = async (target: Workout, completed: boolean, miles: number | null) => {
    setSaving(true);
    setSaveError(null);
    try {
      await onUpdateCompletion(target.id, completed, miles);
      if (completed && !target.completed_at) AccessibilityInfo.announceForAccessibility("Run complete");
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "Your run wasn’t saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const eyebrow = view === "month"
    ? fromISODate(selectedDate).toLocaleDateString(undefined, { year: "numeric" })
    : view === "week"
      ? `${shortDate(weekDates[0])} – ${shortDate(weekDates[6])}`
      : `${selectedDate === today ? "Today, " : ""}${fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}`;
  const title = view === "month"
    ? fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long" })
    : view === "week"
      ? getWeekTitle(weekDates[0], today)
      : workout ? getWorkoutTitle(workout) : "Nothing planned";
  const dayStatus = !workout
    ? "Open day"
    : workout.completed_at
      ? "Completed"
      : workout.activity_type === "rest" ? "No running" : "Planned";

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style={pastHero ? "dark" : "light"} />
      <ScrollView
        style={{ flex: 1 }}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => setPastHero(heroHeight > 0 && nativeEvent.contentOffset.y > heroHeight - insets.top)}
        contentContainerStyle={{ paddingBottom: insets.bottom + (canComplete ? 168 : 104) }}
      >
        <View
          onLayout={({ nativeEvent }) => setHeroHeight(nativeEvent.layout.height)}
          className="rounded-b-[32px] px-5 pb-5"
          style={{ paddingTop: insets.top + 12, backgroundColor: "#701A50", experimental_backgroundImage: heroGradient, backgroundImage: heroGradient }}
        >
          <View className="mx-auto w-full max-w-2xl">
            <View className="h-11 flex-row items-center justify-between">
              <Text className="text-lg font-bold text-white">rari</Text>
              <View className="flex-row items-center gap-3">
                {selectedDate !== today ? (
                  <GlassSurface tone="dark" interactive style={{ borderRadius: 22 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Back to today" onPress={() => selectDate(today)} className="h-11 justify-center px-4">
                      <Text className="text-sm font-semibold text-white">Today</Text>
                    </Pressable>
                  </GlassSurface>
                ) : null}
                <Pressable accessibilityRole="button" accessibilityLabel="Account" onPress={onOpenAccount} className="h-11 w-11 items-center justify-center active:opacity-80">
                  <AthleteAvatar athlete={athlete} className="h-10 w-10" textClassName="text-sm" />
                </Pressable>
              </View>
            </View>

            <Text className="mt-6 text-sm font-semibold text-white/80">{eyebrow}</Text>
            <Text accessibilityRole="header" className="mt-1 text-4xl font-bold tracking-tight text-white">{title}</Text>
            <View className="mt-3 min-h-8 flex-row items-center gap-4">
              {view !== "day" ? (
                <>
                  <Text className="text-2xl font-bold text-white">{formatMiles(range.planned)} mi</Text>
                  <Text className="text-sm font-semibold text-white">{range.runs} {range.runs === 1 ? "run" : "runs"} planned</Text>
                </>
              ) : (
                <>
                  {workout && workout.planned_miles !== null ? (
                    <Text className="text-2xl font-bold text-white">{formatMiles(workout.planned_miles)} mi</Text>
                  ) : null}
                  <Text className="text-sm font-semibold text-white">{dayStatus}</Text>
                </>
              )}
            </View>

            {view !== "week" ? (
              <View className="mb-2 mt-7 flex-row justify-between">
                <Text className="text-xs font-semibold text-white/80">{view === "day" ? "Miles this week" : "Completed so far"}</Text>
                <Text className="text-xs font-bold text-white">
                  {view === "day" ? `${formatMiles(week.completed)} of ${formatMiles(week.planned)} mi` : `${formatMiles(month.completed)} mi`}
                </Text>
              </View>
            ) : null}
            {view !== "month" ? (
              <View className={view === "week" ? "mt-5" : ""}>
                <WeekBars dates={weekDates} workoutByDate={workoutByDate} selectedDate={view === "day" ? selectedDate : undefined} onSelectDate={openDay} />
              </View>
            ) : null}
          </View>
        </View>

        <View className="mx-auto w-full max-w-2xl px-5 pt-5">
          {saveError || error ? (
            <Text accessibilityRole="alert" className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{saveError ?? error}</Text>
          ) : null}

          {view === "day" ? (
            <>
              {workout?.completed_at ? (
                <RunLogCard
                  workout={workout}
                  saving={saving}
                  onChangeMiles={(miles) => void updateCompletion(workout, true, miles)}
                  onEdit={() => setEditingLog(true)}
                  onUndo={() => void updateCompletion(workout, false, null)}
                />
              ) : null}
              <View className="rounded-3xl border border-[#F0E2EA] bg-white p-5">
                <Text className="text-base font-bold text-ink">Notes from your coach</Text>
                <Text className={`mt-3 text-base leading-7 ${workout?.notes ? "text-ink" : "text-muted"}`}>
                  {workout ? workout.notes || "No notes for this one." : "This day is open. Ask your coach if you’re unsure what to do."}
                </Text>
              </View>
            </>
          ) : null}

          {view === "week" ? (
            <View className="gap-2">
              {weekDates.map((date) => {
                const item = workoutByDate.get(date);
                const detail = !item
                  ? null
                  : item.completed_at
                    ? item.actual_miles !== null ? `✓ Ran ${formatMiles(item.actual_miles)} mi` : "✓ Completed"
                    : firstNoteLine(item);
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    onPress={() => openDay(date)}
                    className={`min-h-[72px] flex-row items-center gap-4 rounded-2xl border bg-white p-4 active:opacity-80 ${date === today ? "border-magenta" : "border-[#F0E2EA]"}`}
                  >
                    <View className="w-10">
                      <Text className="text-xs font-semibold text-muted">{fromISODate(date).toLocaleDateString(undefined, { weekday: "short" })}</Text>
                      <Text className="mt-0.5 text-lg font-bold text-ink">{fromISODate(date).getDate()}</Text>
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className={item ? "font-bold text-ink" : "text-muted"}>{item ? getWorkoutTitle(item) : "Nothing planned"}</Text>
                      {detail ? <Text numberOfLines={1} className="mt-0.5 text-sm text-muted">{detail}</Text> : null}
                    </View>
                    {item && item.planned_miles !== null ? <Text className="font-bold text-ink">{formatMiles(item.planned_miles)} mi</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {view === "month" ? (
            <MonthView dates={getMonthDates(selectedDate)} workouts={workouts} selectedDate={selectedDate} onSelectDate={openDay} />
          ) : null}
        </View>
      </ScrollView>

      <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 px-5" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <View pointerEvents="box-none" className="mx-auto w-full max-w-md gap-3">
          {canComplete && workout ? (
            <GlassSurface tone="brand" interactive style={{ borderRadius: 28 }}>
              <Pressable
                disabled={saving}
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                onPress={() => void updateCompletion(workout, true, workout.planned_miles)}
                className="h-14 items-center justify-center"
              >
                <Text className="text-base font-semibold text-white">
                  {saving ? "Saving…" : `Mark ${formatMiles(workout.planned_miles ?? 0)} mi complete`}
                </Text>
              </Pressable>
            </GlassSurface>
          ) : null}

          <GlassSurface tone="light" style={{ borderRadius: 30 }}>
            <View className="h-[60px] flex-row items-center px-2">
              <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${view}`} onPress={() => navigate(-1)} className="h-11 w-11 items-center justify-center">
                <Text className="text-2xl text-ink">‹</Text>
              </Pressable>
              <View className="flex-1 flex-row" accessibilityRole="tablist">
                {views.map((item) => {
                  const selected = item === view;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      onPress={() => setView(item)}
                      className={`h-11 flex-1 items-center justify-center rounded-full ${selected ? "bg-magenta/10" : ""}`}
                    >
                      <Text className={`text-sm font-semibold capitalize ${selected ? "text-magenta" : "text-ink"}`}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Next ${view}`} onPress={() => navigate(1)} className="h-11 w-11 items-center justify-center">
                <Text className="text-2xl text-ink">›</Text>
              </Pressable>
            </View>
          </GlassSurface>
        </View>
      </View>

      {workout?.activity_type === "run" ? (
        <LogRunModal
          visible={editingLog}
          workout={workout}
          onClose={() => setEditingLog(false)}
          onSave={(completed, actualMiles) => onUpdateCompletion(workout.id, completed, actualMiles)}
        />
      ) : null}
    </View>
  );
}
