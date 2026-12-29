import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { formatClock } from "@/lib/release";

const ITEM_WIDTH = 80;
const HOURS = Array.from({ length: 18 }, (_, index) => `${String(index + 5).padStart(2, "0")}:00`);

interface Props {
  /** HH:MM */
  value: string;
  label: string;
  onChange: (time: string) => void;
}

/** A sideways row of whole hours from 5 AM to 10 PM. */
export function TimePicker({ value, label, onChange }: Props) {
  const times = HOURS.includes(value) ? HOURS : [...HOURS, value].sort();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  // Once, when it first appears, so the chosen time is in view but tapping never moves the row.
  const placed = useRef(false);
  const showSelected = () => {
    if (placed.current) return;
    placed.current = true;
    list.current?.scrollTo({ x: Math.max(0, times.indexOf(value) - 1) * ITEM_WIDTH, animated: false });
  };
  return (
    <ScrollView ref={list} onContentSizeChange={showSelected} horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {times.map((time) => {
        const selected = time === value;
        return (
          <Pressable
            key={time}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${label} ${formatClock(time)}`}
            onPress={() => onChange(time)}
            className={`h-11 w-[72px] items-center justify-center rounded-xl border ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
          >
            <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{formatClock(time)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
