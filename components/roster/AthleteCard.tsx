import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { Athlete } from "@/types";
import { formatMiles } from "@/lib/mileage";

interface Props {
  athlete: Athlete;
  weeklyMiles: number;
  onPress: () => void;
  layout?: "grid" | "list";
}

const avatarColors = ["bg-lime", "bg-sky-100", "bg-orange-100", "bg-violet-100"];

export function AthleteCard({ athlete, weeklyMiles, onPress, layout = "grid" }: Props) {
  const isList = layout === "list";
  const initials = athlete.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const colorIndex = athlete.name.charCodeAt(0) % avatarColors.length;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${athlete.name}'s schedule`}
      onPress={onPress}
      className="border border-[#E6E9E1] bg-white active:opacity-80"
      style={[styles.card, isList ? styles.listCard : styles.gridCard]}
    >
      {athlete.avatar_url ? (
        <Image source={{ uri: athlete.avatar_url }} className="rounded-full" style={isList ? styles.listAvatar : styles.gridAvatar} />
      ) : (
        <View className={`items-center justify-center rounded-full ${avatarColors[colorIndex]}`} style={isList ? styles.listAvatar : styles.gridAvatar}>
          <Text className="font-bold text-ink" style={isList ? styles.listInitials : styles.gridInitials}>{initials}</Text>
        </View>
      )}
      <View className="min-w-0" style={isList ? styles.listDetails : styles.gridDetails}>
        <Text numberOfLines={1} className="text-lg font-bold text-ink">{athlete.name}</Text>
        <View className="self-start rounded-full bg-canvas px-3 py-1.5" style={isList ? styles.listMileage : styles.gridMileage}>
          <Text className="text-xs font-semibold text-forest">{formatMiles(weeklyMiles)} mi this week</Text>
        </View>
        {!isList ? (
          <Text className="mt-1 text-sm text-muted">View schedule  <Text className="text-forest">→</Text></Text>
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
  gridAvatar: {
    width: 56,
    height: 56
  },
  listAvatar: {
    width: 48,
    height: 48
  },
  gridInitials: {
    fontSize: 18
  },
  listInitials: {
    fontSize: 16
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
    color: "#245B45",
    fontSize: 24
  }
});
