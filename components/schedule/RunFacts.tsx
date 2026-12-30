import { Text, View } from "react-native";
import { getRunFacts } from "@/lib/runFacts";
import type { Workout } from "@/types";

/** Distance, time, pace and heart rate, in small type. Hidden when only the distance is known. `ink` suits coloured cards. */
export function RunFacts({ workout, ink }: { workout: Workout; ink?: string }) {
  const facts = getRunFacts(workout);
  if (facts.length < 2) return null;
  return (
    <View className="flex-row gap-5">
      {facts.map((fact) => (
        <View key={fact.label} accessible accessibilityLabel={`${fact.value} ${fact.label}`}>
          <Text maxFontSizeMultiplier={1.5} className={`text-base font-bold ${ink ?? "text-ink"}`}>{fact.value}</Text>
          <Text maxFontSizeMultiplier={1.5} className={`text-xs ${ink ?? "text-muted"}`}>{fact.label}</Text>
        </View>
      ))}
    </View>
  );
}
