import { Pressable, Text, useWindowDimensions, View } from "react-native";
import type { Workout } from "@/types";
import { formatMiles, fromISODate, mileageBetween } from "@/lib/mileage";
import { getActivityLabel, hasWorkoutPlan } from "@/lib/workout";

export type WeekLayout = "list" | "columns";

interface Props {
  dates: string[];
  workouts: Workout[];
  onSelectDate: (date: string) => void;
  layout: WeekLayout;
  onLayoutChange: (layout: WeekLayout) => void;
}

function WeekLayoutSwitcher({ value, onChange }: { value: WeekLayout; onChange: (layout: WeekLayout) => void }) {
  return (
    <View className="flex-row rounded-xl bg-[#F4E8EF] p-1">
      {(["columns", "list"] as const).map((layout) => {
        const selected = value === layout;
        const iconColor = selected ? "#701A50" : "#806D78";
        return (
          <Pressable
            key={layout}
            accessibilityRole="tab"
            accessibilityLabel={`${layout === "columns" ? "Columns" : "List"} view`}
            accessibilityState={{ selected }}
            onPress={() => onChange(layout)}
            className="h-9 w-10 items-center justify-center rounded-lg"
            style={selected ? { backgroundColor: "#FFFFFF" } : undefined}
          >
            {layout === "columns" ? (
              <View className="flex-row gap-[2px]">
                {[0, 1, 2].map((column) => (
                  <View key={column} className="h-4 w-[3px] rounded-sm" style={{ backgroundColor: iconColor }} />
                ))}
              </View>
            ) : (
              <View className="gap-[3px]">
                {[0, 1, 2].map((row) => (
                  <View key={row} className="h-[2px] w-4 rounded-full" style={{ backgroundColor: iconColor }} />
                ))}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function WeekDayCard({ date, workout, layout, onPress }: {
  date: string;
  workout?: Workout;
  layout: WeekLayout;
  onPress: () => void;
}) {
  const dateObj = fromISODate(date);
  const dayLabel = dateObj.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const planned = workout ? hasWorkoutPlan(workout) : false;

  if (layout === "columns") {
    return (
      <Pressable
        onPress={onPress}
        className="min-h-[160px] min-w-0 flex-1 rounded-2xl border border-[#F0E2EA] bg-white p-3 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel={`Edit workout for ${dayLabel}`}
      >
        <Text className="text-xs font-semibold uppercase text-muted">{dateObj.toLocaleDateString(undefined, { weekday: "short" })}</Text>
        <Text className="text-lg font-bold text-ink">{dateObj.getDate()}</Text>
        {workout && planned ? (
          <>
            {workout.activity_type === "run" ? (
              <Text className="mt-3 font-bold text-ink">{formatMiles(workout.planned_miles ?? 0)} mi</Text>
            ) : (
              <Text className="mt-3 font-bold text-ink">{getActivityLabel(workout.activity_type)}</Text>
            )}
            <Text numberOfLines={4} className="mt-1 text-xs leading-4 text-muted">{workout.notes || "No notes added yet."}</Text>
            {workout.completed_at ? (
              <Text className="mt-2 text-xs font-semibold text-magenta">
                Complete{workout.actual_miles !== null ? ` · ${formatMiles(workout.actual_miles)} actual mi` : ""}
              </Text>
            ) : null}
          </>
        ) : workout ? (
          <Text className="mt-3 text-xs font-medium text-magenta">
            Completed run{workout.actual_miles !== null ? ` · ${formatMiles(workout.actual_miles)} mi` : ""}
          </Text>
        ) : (
          <Text className="mt-3 text-xs font-medium text-muted">No workout planned<Text className="text-magenta"> · Plan</Text></Text>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-4 rounded-2xl border border-[#F0E2EA] bg-white p-4 active:opacity-80"
      accessibilityRole="button"
      accessibilityLabel={`Edit workout for ${dayLabel}`}
    >
      <View className="w-14">
        <Text className="text-xs font-semibold uppercase text-muted">{dateObj.toLocaleDateString(undefined, { weekday: "short" })}</Text>
        <Text className="mt-1 text-lg font-bold text-ink">{dateObj.getDate()}</Text>
      </View>
      <View className="h-10 w-px bg-[#F0E2EA]" />
      <View className="min-w-0 flex-1">
        {workout && planned ? (
          <>
            {workout.activity_type === "run" ? (
              <Text className="font-bold text-ink">{formatMiles(workout.planned_miles ?? 0)} miles</Text>
            ) : (
              <Text className="font-bold text-ink">{getActivityLabel(workout.activity_type)}</Text>
            )}
            <Text numberOfLines={2} className="mt-1 text-sm leading-5 text-muted">{workout.notes || "No notes added yet."}</Text>
            {workout.completed_at ? (
              <Text className="mt-1 text-xs font-semibold text-magenta">
                Complete{workout.actual_miles !== null ? ` · ${formatMiles(workout.actual_miles)} actual mi` : ""}
              </Text>
            ) : null}
          </>
        ) : workout ? (
          <Text className="text-sm font-semibold text-magenta">
            Completed run{workout.actual_miles !== null ? ` · ${formatMiles(workout.actual_miles)} mi` : ""}
          </Text>
        ) : (
          <Text className="text-sm font-medium text-muted">No workout planned <Text className="text-magenta">· Plan workout</Text></Text>
        )}
      </View>
      <Text className="text-xl text-muted">›</Text>
    </Pressable>
  );
}

export function WeekView({ dates, workouts, onSelectDate, layout, onLayoutChange }: Props) {
  const { width } = useWindowDimensions();
  const total = mileageBetween(workouts, dates[0], dates[dates.length - 1]);
  const byDate = new Map(workouts.map((workout) => [workout.date, workout]));
  const columns = width >= 1100 ? 7 : width >= 600 ? 4 : 2;
  const dateRows = Array.from({ length: Math.ceil(dates.length / columns) }, (_, index) =>
    dates.slice(index * columns, (index + 1) * columns)
  );

  return (
    <View>
      <View className="mb-4 flex-row items-center justify-between rounded-3xl bg-magenta px-5 py-5">
        <View>
          <Text className="text-sm font-medium text-white/75">Planned this week</Text>
          <Text className="mt-1 text-3xl font-bold text-white">{formatMiles(total)} <Text className="text-base font-medium text-white/75">mi</Text></Text>
        </View>
        <View className="h-12 w-12 items-center justify-center rounded-full bg-white/15">
          <Text className="text-xl text-white">↗</Text>
        </View>
      </View>
      <View className="mb-3 flex-row items-center justify-end">
        <WeekLayoutSwitcher value={layout} onChange={onLayoutChange} />
      </View>
      {layout === "list" ? (
        <View className="gap-2">
          {dates.map((date) => <WeekDayCard key={date} date={date} workout={byDate.get(date)} layout={layout} onPress={() => onSelectDate(date)} />)}
        </View>
      ) : (
        <View className="gap-2">
          {dateRows.map((row, rowIndex) => (
            <View key={`week-row-${rowIndex}`} className="flex-row gap-2">
              {row.map((date) => <WeekDayCard key={date} date={date} workout={byDate.get(date)} layout={layout} onPress={() => onSelectDate(date)} />)}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
