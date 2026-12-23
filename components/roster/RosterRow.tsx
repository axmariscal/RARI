import { Pressable, Text, View } from "react-native";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import { formatMiles } from "@/lib/mileage";
import type { RosterStatus } from "@/lib/roster";
import type { Athlete } from "@/types";

interface Props {
  athlete: Athlete;
  status: RosterStatus;
  plannedMiles: number;
  completedMiles: number;
  connected: boolean;
  onPress: () => void;
}

export function RosterRow({ athlete, status, plannedMiles, completedMiles, connected, onPress }: Props) {
  const miles = connected && plannedMiles > 0 ? `${formatMiles(completedMiles)} of ${formatMiles(plannedMiles)} mi` : `${formatMiles(plannedMiles)} mi`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${athlete.name}. ${status.label}. ${connected ? `${formatMiles(completedMiles)} of ${formatMiles(plannedMiles)} miles this week` : `${formatMiles(plannedMiles)} miles planned this week`}`}
      onPress={onPress}
      className="min-h-[76px] flex-row items-center gap-3 rounded-2xl border border-[#F0E2EA] bg-white px-4 py-3 active:opacity-80"
    >
      <AthleteAvatar athlete={athlete} className="h-12 w-12" textClassName="text-base" />
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="text-base font-bold text-ink">{athlete.name}</Text>
        <Text numberOfLines={1} className={`mt-0.5 text-sm ${status.needsAttention ? "font-semibold text-magenta" : "text-muted"}`}>{status.label}</Text>
      </View>
      <View className="items-end">
        <Text className="font-bold text-ink">{miles}</Text>
        <Text className="mt-0.5 text-xs text-muted">this week</Text>
      </View>
    </Pressable>
  );
}
