import { Text, View } from "react-native";
import { formatMoment } from "@/lib/release";
import { getActivityLabel } from "@/lib/workout";
import type { LockedWorkout } from "@/types";

export function getLockedTitle(locked: LockedWorkout): string {
  return locked.activity_type ? getActivityLabel(locked.activity_type) : "Training";
}

export function getLockedDetail(locked: LockedWorkout): string {
  return locked.releases_at ? `Details at ${formatMoment(new Date(locked.releases_at), new Date())}` : "Your coach will share the details";
}

/** A day whose workout exists but hasn't been shared yet. */
export function LockedDay({ locked }: { locked: LockedWorkout }) {
  return (
    <View className="rounded-3xl border border-dashed border-line-strong bg-surface p-5">
      <Text accessibilityRole="header" className="text-2xl font-bold tracking-tight text-ink">{getLockedTitle(locked)}</Text>
      <Text className="mt-1 text-base font-semibold text-accent">{getLockedDetail(locked)}</Text>
      <Text className="mt-4 text-base leading-7 text-muted">Your coach has this day planned. It will open here.</Text>
    </View>
  );
}
