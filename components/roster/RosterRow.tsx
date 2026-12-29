import { Pressable, Text, View } from "react-native";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import type { RosterEntry } from "@/components/roster/useRoster";
import { formatMiles } from "@/lib/mileage";

interface Props {
  entry: RosterEntry;
  onPress: () => void;
}

export function RosterRow({ entry: { athlete, status, plannedMiles, completedMiles, connected }, onPress }: Props) {
  const showProgress = connected && plannedMiles > 0;
  const miles = showProgress ? `${formatMiles(completedMiles)} of ${formatMiles(plannedMiles)} mi` : `${formatMiles(plannedMiles)} mi`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${athlete.name}. ${status.label}. ${connected ? `${formatMiles(completedMiles)} of ${formatMiles(plannedMiles)} miles this week` : `${formatMiles(plannedMiles)} miles planned this week`}`}
      onPress={onPress}
      className="min-h-[76px] flex-row items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 active:opacity-80"
    >
      <AthleteAvatar athlete={athlete} className="h-12 w-12" textClassName="text-base" />
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="text-base font-bold text-ink">{athlete.name}</Text>
        <Text numberOfLines={1} className={`mt-0.5 text-sm ${status.needsAttention ? "font-semibold text-accent" : "text-muted"}`}>{status.label}</Text>
      </View>
      <View className="items-end">
        <Text className="text-sm font-bold text-ink">{miles}</Text>
        {showProgress ? (
          <View className="mt-2 h-1.5 w-20 overflow-hidden rounded-full bg-track">
            <View className="h-1.5 rounded-full bg-accent" style={{ width: `${Math.min(100, (completedMiles / plannedMiles) * 100)}%` }} />
          </View>
        ) : <Text className="mt-0.5 text-xs text-muted">this week</Text>}
      </View>
    </Pressable>
  );
}
