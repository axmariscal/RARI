import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Athlete } from "@/types";
import { formatMiles } from "@/lib/mileage";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";

interface Props {
  athlete: Athlete;
  weeklyMiles: number;
  onPress: () => void;
  layout?: "grid" | "list";
}

export function AthleteCard({ athlete, weeklyMiles, onPress, layout = "grid" }: Props) {
  const isList = layout === "list";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${athlete.name}'s schedule`}
      onPress={onPress}
      className="border border-[#F0E2EA] bg-white active:opacity-80"
      style={[styles.card, isList ? styles.listCard : styles.gridCard]}
    >
      <AthleteAvatar
        athlete={athlete}
        className={isList ? "h-12 w-12" : "h-14 w-14"}
        textClassName={isList ? "text-base" : "text-lg"}
      />
      <View className="min-w-0" style={isList ? styles.listDetails : styles.gridDetails}>
        <Text numberOfLines={1} className="text-lg font-bold text-ink">{athlete.name}</Text>
        <View className="self-start rounded-full bg-canvas px-3 py-1.5" style={isList ? styles.listMileage : styles.gridMileage}>
          <Text className="text-xs font-semibold text-magenta">{formatMiles(weeklyMiles)} mi this week</Text>
        </View>
        {!isList ? (
          <Text className="mt-1 text-sm text-muted">View schedule  <Text className="text-magenta">→</Text></Text>
        ) : null}
      </View>
      {isList ? <Text style={styles.listArrow}>›</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 20
  },
  gridCard: {
    flex: 1,
    minHeight: 192
  },
  listCard: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 16
  },
  gridDetails: {
    marginTop: "auto",
    paddingTop: 24
  },
  listDetails: {
    flex: 1,
    marginLeft: 16,
    paddingRight: 8
  },
  gridMileage: {
    marginTop: 8
  },
  listMileage: {
    marginTop: 4
  },
  listArrow: {
    marginLeft: 8,
    color: "#701A50",
    fontSize: 24
  }
});
