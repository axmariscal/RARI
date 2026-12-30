import { memo, type ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import type { DayMark } from "@/lib/calendar";
import { getWeekDates } from "@/lib/mileage";

export const ROW_HEIGHT = 48;

/** The dot under a date: filled once done, open while planned, grey if missed or not shared yet. Long runs are bigger. */
export function DayDot({ mark }: { mark: DayMark }) {
  if (mark.kind === "rest") return null;
  const color = mark.done ? "border-accent bg-accent" : mark.missed || mark.kind === "hidden" ? "border-faint" : "border-accent";
  return <View className={`rounded-full border-[1.5px] ${mark.kind === "long" ? "h-[11px] w-[11px]" : "h-[7px] w-[7px]"} ${color}`} />;
}

interface Props {
  /** The Monday this row starts on. */
  weekStart: string;
  marks: Map<string, DayMark>;
  /** Null when the selected day isn't in this row. */
  selectedDate: string | null;
  today: string;
  /** YYYY-MM. Days outside it are left out. Leave out to show every day. */
  month?: string;
  /** Fades in the days outside the month as the calendar folds into this week. */
  outsideStyle?: ComponentProps<typeof Animated.View>["style"];
  onSelect: (date: string) => void;
}

/** Seven days of the calendar. Redraws only when something in this week changes. */
export const WeekRow = memo(function WeekRow({ weekStart, marks, selectedDate, today, month, outsideStyle, onSelect }: Props) {
  return (
    <View className="flex-row" style={{ height: ROW_HEIGHT }}>
      {getWeekDates(weekStart).map((date) => {
        const outside = month !== undefined && !date.startsWith(month);
        if (outside && !outsideStyle) return <View key={date} className="flex-1" />;
        const mark = marks.get(date);
        const selected = date === selectedDate;
        const day = (
          <>
            <View className={`h-8 w-8 items-center justify-center rounded-full ${selected ? "bg-primary" : ""}`}>
              <Text maxFontSizeMultiplier={1.4} className={`text-base ${selected ? "font-bold text-white" : date === today ? "font-bold text-accent" : "text-ink"}`}>{Number(date.slice(8))}</Text>
            </View>
            <View className="mt-px h-[11px] justify-center">{mark ? <DayDot mark={mark} /> : null}</View>
          </>
        );
        if (outside) {
          return (
            <Animated.View key={date} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ flex: 1, alignItems: "center", paddingTop: 2 }, outsideStyle]}>
              {day}
            </Animated.View>
          );
        }
        const spoken = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${date === today ? "Today, " : ""}${spoken}, ${mark?.label ?? "nothing planned"}`}
            onPress={() => onSelect(date)}
            className="flex-1 items-center pt-0.5"
          >
            {day}
          </Pressable>
        );
      })}
    </View>
  );
});
