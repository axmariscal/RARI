import { Pressable, StyleSheet, Text, View } from "react-native";
import { fromISODate, formatMiles } from "@/lib/mileage";
import type { Workout } from "@/types";
import { getActivityLabel } from "@/lib/workout";

const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

interface Props {
  dates: (string | null)[];
  workouts: Workout[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

export function MonthView({ dates, workouts, selectedDate, onSelectDate }: Props) {
  const byDate = new Map(workouts.map((workout) => [workout.date, workout]));
  const weeks = Array.from({ length: dates.length / 7 }, (_, index) => dates.slice(index * 7, (index + 1) * 7));
  return (
    <View className="rounded-3xl border border-[#F0E2EA] bg-white p-4 sm:p-6">
      <View className="mb-2 flex-row">
        {weekdays.map((day, index) => <Text key={`${day}-${index}`} className="flex-1 py-2 text-center text-xs font-semibold text-muted">{day}</Text>)}
      </View>
      <View>
        {weeks.map((week, weekIndex) => (
          <View key={`week-${weekIndex}`} style={styles.weekRow}>
            {week.map((date, dayIndex) => {
              const workout = date ? byDate.get(date) : undefined;
              const selected = date === selectedDate;
              const dayNumber = date ? fromISODate(date).getDate() : "";
              return (
                <Pressable
                  key={date ?? `blank-${weekIndex}-${dayIndex}`}
                  disabled={!date}
                  onPress={() => date && onSelectDate(date)}
                  accessibilityRole={date ? "button" : undefined}
                  accessibilityLabel={date ? `${date}${workout ? `, ${workout.activity_type === "run" ? workout.planned_miles === null ? "completed run" : `${formatMiles(workout.planned_miles)} miles${workout.completed_at ? ", completed" : ""}` : getActivityLabel(workout.activity_type)}` : ", no workout planned"}${workout?.notes ? ", notes available" : ""}` : undefined}
                  style={styles.dayCell}
                >
                  {date ? (
                    <View style={[styles.dayTile, selected ? styles.selectedDay : undefined]}>
                      <Text className="text-sm font-medium" style={selected ? styles.selectedText : styles.dayText}>{dayNumber}</Text>
                      {workout ? (
                        <View style={[styles.mileagePill, selected ? styles.selectedMileage : styles.mileage]}>
                          <Text className="text-[10px] font-bold sm:text-xs" style={selected ? styles.selectedText : styles.mileageText}>
                            {workout.activity_type === "run"
                              ? workout.planned_miles === null ? "✓" : workout.completed_at ? `✓ ${formatMiles(workout.planned_miles)}` : `${formatMiles(workout.planned_miles)} mi`
                              : workout.activity_type === "rest" ? "Rest" : "XT"}
                          </Text>
                        </View>
                      ) : null}
                      {workout?.notes ? <View style={[styles.noteDot, selected ? styles.selectedNoteDot : undefined]} /> : null}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View className="mt-4 flex-row items-center gap-2">
        <View className="h-1.5 w-1.5 rounded-full bg-magenta" />
        <Text className="text-xs text-muted">Notes added</Text>
        <Text className="ml-3 text-xs text-muted"><Text className="font-bold text-magenta">✓</Text> Completed</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  weekRow: {
    flexDirection: "row",
    marginBottom: 4
  },
  dayCell: {
    flex: 1,
    minHeight: 64,
    alignItems: "center",
    paddingHorizontal: 2,
    paddingVertical: 4
  },
  dayTile: {
    width: "100%",
    minHeight: 48,
    alignItems: "center",
    borderRadius: 16,
    paddingVertical: 8
  },
  selectedDay: {
    backgroundColor: "#701A50"
  },
  selectedText: {
    color: "#FFFFFF"
  },
  dayText: {
    color: "#2B1424"
  },
  selectedMileage: {
    backgroundColor: "rgba(255, 255, 255, 0.2)"
  },
  mileage: {
    backgroundColor: "rgba(247, 37, 133, 0.16)"
  },
  mileagePill: {
    marginTop: 4,
    borderRadius: 9999,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  mileageText: {
    color: "#701A50"
  },
  selectedNoteDot: {
    backgroundColor: "#FFFFFF"
  },
  noteDot: {
    width: 4,
    height: 4,
    marginTop: 4,
    borderRadius: 2,
    backgroundColor: "#701A50"
  }
});
