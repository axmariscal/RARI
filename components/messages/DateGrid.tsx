import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { fromISODate, getMonthDates, toISODate } from "@/lib/mileage";

const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

interface Props {
  value: string | null;
  onChange: (date: string) => void;
}

/** Month grid for choosing one upcoming day. */
export function DateGrid({ value, onChange }: Props) {
  const today = toISODate(new Date());
  const [month, setMonth] = useState(value ?? today);
  const cells = getMonthDates(month);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  const isThisMonth = month.slice(0, 7) <= today.slice(0, 7);

  const changeMonth = (direction: number) => {
    const date = fromISODate(month);
    date.setDate(1);
    date.setMonth(date.getMonth() + direction);
    setMonth(toISODate(date));
  };

  return (
    <View className="rounded-2xl border border-line-strong bg-panel p-3">
      <View className="flex-row items-center justify-between">
        <Pressable disabled={isThisMonth} accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => changeMonth(-1)} className="h-11 w-11 items-center justify-center">
          <Text maxFontSizeMultiplier={1.1} className={`text-2xl ${isThisMonth ? "text-faint" : "text-accent"}`}>‹</Text>
        </Pressable>
        <Text className="font-semibold text-ink">{fromISODate(month).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => changeMonth(1)} className="h-11 w-11 items-center justify-center">
          <Text maxFontSizeMultiplier={1.1} className="text-2xl text-accent">›</Text>
        </Pressable>
      </View>
      <View className="flex-row">
        {weekdays.map((day, index) => <Text key={`${day}-${index}`} maxFontSizeMultiplier={1.4} className="flex-1 text-center text-xs font-semibold text-muted">{day}</Text>)}
      </View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} className="flex-row">
          {week.map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} className="h-11 flex-1" />;
            const selected = date === value;
            const past = date < today;
            return (
              <Pressable
                key={date}
                disabled={past}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: past }}
                accessibilityLabel={fromISODate(date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                onPress={() => onChange(date)}
                className="h-11 flex-1 items-center justify-center"
              >
                <View className={`h-9 w-9 items-center justify-center rounded-full ${selected ? "bg-primary" : ""}`}>
                  <Text maxFontSizeMultiplier={1.6} className={`text-sm font-medium ${selected ? "text-white" : past ? "text-faint" : date === today ? "text-accent" : "text-ink"}`}>{fromISODate(date).getDate()}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
