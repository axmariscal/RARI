import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { RosterGroup } from "@/components/roster/RosterGroup";
import { useRoster } from "@/components/roster/useRoster";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { formatMiles } from "@/lib/mileage";

export function CoachRoster() {
  const { error, createAthlete, refresh } = useAppData();
  const roster = useRoster();
  const [addVisible, setAddVisible] = useState(false);

  const attention = roster.filter((entry) => entry.status.needsAttention);
  const others = roster.filter((entry) => !entry.status.needsAttention);
  const planned = roster.reduce((total, entry) => total + entry.plannedMiles, 0);
  const completed = roster.reduce((total, entry) => total + entry.completedMiles, 0);
  const openAthlete = (id: string) => router.push({ pathname: "/coach/home/athlete/[id]", params: { id } });

  return (
    <>
      <Screen
        wide
        title="Athletes"
        subtitle={roster.length ? `This week · ${formatMiles(completed)} of ${formatMiles(planned)} mi` : undefined}
        trailing={<HeaderButton symbol label="+" accessibilityLabel="Add athlete" onPress={() => setAddVisible(true)} />}
        onRefresh={refresh}
      >
        <ErrorNotice message={error} />
        {roster.length ? (
          <>
            <RosterGroup title="Needs attention" entries={attention} onSelect={openAthlete} />
            <RosterGroup title={attention.length ? "Everyone else" : "All on track"} entries={others} onSelect={openAthlete} />
          </>
        ) : (
          <View className="items-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12">
            <Text className="text-lg font-bold text-ink">Your roster starts here</Text>
            <Text className="mb-5 mt-2 max-w-sm text-center text-sm leading-5 text-muted">Add your first athlete, then plan their week and invite them to connect.</Text>
            <PrimaryButton label="Add your first athlete" onPress={() => setAddVisible(true)} />
          </View>
        )}
      </Screen>
      <AddAthleteModal visible={addVisible} onClose={() => setAddVisible(false)} onSave={createAthlete} />
    </>
  );
}
