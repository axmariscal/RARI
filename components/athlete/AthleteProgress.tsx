import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { Tile } from "@/components/ui/Tile";
import { addDays, formatMiles, fromISODate, getMonday, getWeekDates, toISODate } from "@/lib/mileage";
import { getMilestones, getRaceBuild, getWeeklyMiles, getWeeksOnPlan } from "@/lib/progress";
import type { GoalRace, LockedWorkout, Workout } from "@/types";

const WEEKS = 8;
const CHART_HEIGHT = 120;

interface Props {
  workouts: Workout[];
  locked: LockedWorkout[];
  excusedWeeks: string[];
  race?: GoalRace;
  error: string | null;
  onRefresh?: () => Promise<void>;
  onAddRace: () => void;
  onBack: () => void;
}

function shortDate(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function describeWeek(weekStart: string, today: string): string {
  const thisWeek = getMonday(today);
  if (weekStart === thisWeek) return "This week so far";
  if (weekStart === addDays(thisWeek, -7)) return "Last week";
  return `Week of ${shortDate(weekStart)}`;
}

/** Miles for each of the last weeks. Tap a bar to read it. */
function MilesChart({ workouts, today }: { workouts: Workout[]; today: string }) {
  const weeks = getWeeklyMiles(workouts, today, WEEKS);
  const [selected, setSelected] = useState(WEEKS - 1);
  const most = Math.max(...weeks.map((week) => week.miles), 1);
  return (
    <View className="rounded-3xl border border-line bg-surface p-5">
      <Text className="text-sm font-semibold text-muted">{describeWeek(weeks[selected].weekStart, today)}</Text>
      <Text className="mt-0.5 text-3xl font-bold tracking-tight text-ink">{formatMiles(weeks[selected].miles)} mi</Text>
      <View className="mt-4 flex-row border-b border-line" style={{ height: CHART_HEIGHT }}>
        {weeks.map((week, index) => (
          <Pressable
            key={week.weekStart}
            accessibilityRole="button"
            accessibilityState={{ selected: index === selected }}
            accessibilityLabel={`${describeWeek(week.weekStart, today)}, ${formatMiles(week.miles)} miles`}
            onPress={() => setSelected(index)}
            className="flex-1 items-center justify-end"
          >
            <View className={`w-6 rounded-t ${index === selected ? "bg-run-workout" : "bg-run-easy/50"}`} style={{ height: week.miles > 0 ? Math.max(4, (week.miles / most) * CHART_HEIGHT) : 2 }} />
          </Pressable>
        ))}
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text className="text-xs text-muted">{shortDate(weeks[0].weekStart)}</Text>
        <Text className="text-xs text-muted">This week</Text>
      </View>
    </View>
  );
}

/** One step for every week of training, filled in up to today. */
function RaceRoad({ race, build }: { race: GoalRace; build: { weeksDone: number; weeksLeft: number } }) {
  const { weeksDone, weeksLeft } = build;
  // The week you're in is a step too. Far-off races get no more steps than fit.
  const steps = Math.min(weeksDone + weeksLeft + 1, 24);
  const left = weeksLeft === 0 ? "This week" : `${weeksLeft} ${weeksLeft === 1 ? "week" : "weeks"} to go`;
  return (
    <View accessible accessibilityLabel={`${race.name}, ${left}`} className="mt-3 rounded-3xl border border-line bg-surface p-5">
      <View className="flex-row items-baseline justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold text-muted">Road to</Text>
          <Text numberOfLines={1} className="mt-0.5 text-lg font-bold text-ink">{race.name}</Text>
        </View>
        <Text className="text-sm font-bold text-accent">{left}</Text>
      </View>
      <View className="mt-4 flex-row items-center gap-1">
        {Array.from({ length: steps }, (_, index) => (
          <View key={index} className={`flex-1 rounded-full ${index === weeksDone ? "h-4 bg-run-long" : index < weeksDone ? "h-2 bg-run-long/60" : "h-2 bg-track"}`} />
        ))}
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text className="text-xs text-muted">{weeksDone > 0 ? `${weeksDone} ${weeksDone === 1 ? "week" : "weeks"} of training done` : "Your build starts here"}</Text>
        <Text className="text-xs text-muted">{shortDate(race.race_date)}</Text>
      </View>
    </View>
  );
}

/** How far the athlete has come and what they're heading for. */
export function AthleteProgress({ workouts, locked, excusedWeeks, race, error, onRefresh, onAddRace, onBack }: Props) {
  const today = toISODate(new Date());
  const { longestRun, biggestWeek, runs, miles } = getMilestones(workouts);
  const thisWeek = getWeekDates(today);
  const weeksOnPlan = getWeeksOnPlan(workouts, excusedWeeks, today, locked.some((item) => thisWeek.includes(item.date)));
  const build = race ? getRaceBuild(workouts, race.race_date, today) : null;

  return (
    <Screen leading={<HeaderButton symbol label="‹" accessibilityLabel="Go back" onPress={onBack} />} title="Progress" subtitle={runs ? "Last 8 weeks" : undefined} onRefresh={onRefresh}>
      <ErrorNotice message={error} />
      {runs ? <MilesChart workouts={workouts} today={today} /> : (
        <View className="items-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12">
          <Text className="text-lg font-bold text-ink">Your progress starts here</Text>
          <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-muted">Finish your first run on Today and your miles will start to build.</Text>
        </View>
      )}
      {race && build ? <RaceRoad race={race} build={build} /> : (
        <Pressable accessibilityRole="button" onPress={onAddRace} className="mt-3 min-h-14 flex-row items-center justify-between gap-4 rounded-3xl border border-line bg-surface px-5 py-4 active:opacity-80">
          <View className="min-w-0 flex-1">
            <Text className="text-base font-bold text-ink">Training for a race?</Text>
            <Text className="mt-0.5 text-sm text-muted">Add it to see the road ahead</Text>
          </View>
          <Text className="text-sm font-semibold text-accent">Add</Text>
        </Pressable>
      )}
      {runs ? (
        <>
          <Text accessibilityRole="header" className="mb-3 mt-6 text-base font-bold text-ink">Milestones</Text>
          <View className="gap-3">
            <View className="flex-row gap-3">
              <Tile label="Longest run" value={`${formatMiles(longestRun)} mi`} detail="Your best so far" tone="warm" />
              {weeksOnPlan > 0
                ? <Tile label="On plan" value={`${weeksOnPlan} ${weeksOnPlan === 1 ? "week" : "weeks"}`} detail={weeksOnPlan === 1 ? "Keep it going" : "In a row"} tone="cool" />
                : <Tile label="All your miles" value={formatMiles(Math.round(miles))} detail="With your coach" tone="cool" />}
            </View>
            <View className="flex-row gap-3">
              <Tile label="Biggest week" value={`${formatMiles(biggestWeek)} mi`} detail="Your most yet" tone="quiet" />
              <Tile label="Runs logged" value={String(runs)} detail="Every one counts" tone="quiet" />
            </View>
          </View>
        </>
      ) : null}
    </Screen>
  );
}
