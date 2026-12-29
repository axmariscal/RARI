import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { RosterRow } from "@/components/roster/RosterRow";
import type { RosterEntry } from "@/components/roster/useRoster";

interface Props {
  title?: string;
  entries: RosterEntry[];
  /** Shows this many first, with a button for the rest. */
  limit?: number;
  onSelect: (entry: RosterEntry) => void;
}

export function RosterGroup({ title, entries, limit, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const [showAll, setShowAll] = useState(false);
  if (!entries.length) return null;
  const visible = limit && !showAll ? entries.slice(0, limit) : entries;
  return (
    <View className="mb-6">
      {title ? <Text accessibilityRole="header" className="mb-3 text-base font-bold text-ink">{title}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        {visible.map((entry) => (
          <View key={entry.athlete.id} style={{ width: width >= 900 ? "49.4%" : "100%" }}>
            <RosterRow entry={entry} onPress={() => onSelect(entry)} />
          </View>
        ))}
      </View>
      {visible.length < entries.length ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} className="mt-1 h-11 items-center justify-center">
          <Text className="text-sm font-semibold text-accent">Show {entries.length - visible.length} more</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
