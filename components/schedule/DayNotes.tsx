import type { ReactNode } from "react";
import { Text, View } from "react-native";

interface Props {
  notes: string;
  /** Shown when there are no notes. */
  empty: string;
  /** The day's main action. */
  children?: ReactNode;
}

/** The coach's notes for a day, and what to do about it. */
export function DayNotes({ notes, empty, children }: Props) {
  return (
    <View>
      <Text className={`text-base leading-6 ${notes ? "text-ink" : "text-muted"}`}>{notes || empty}</Text>
      {children ? <View className="mt-4">{children}</View> : null}
    </View>
  );
}
