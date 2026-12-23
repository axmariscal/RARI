import { Text, useWindowDimensions, View } from "react-native";
import { RosterRow } from "@/components/roster/RosterRow";
import type { RosterEntry } from "@/components/roster/useRoster";

interface Props {
  title?: string;
  entries: RosterEntry[];
  onSelect: (athleteId: string) => void;
}

export function RosterGroup({ title, entries, onSelect }: Props) {
  const { width } = useWindowDimensions();
  if (!entries.length) return null;
  return (
    <View className="mb-6">
      {title ? <Text accessibilityRole="header" className="mb-3 text-base font-bold text-ink">{title}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        {entries.map((entry) => (
          <View key={entry.athlete.id} style={{ width: width >= 900 ? "49.4%" : "100%" }}>
            <RosterRow {...entry} onPress={() => onSelect(entry.athlete.id)} />
          </View>
        ))}
      </View>
    </View>
  );
}
