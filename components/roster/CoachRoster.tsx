import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { ReleaseCard } from "@/components/roster/ReleaseCard";
import { RosterGroup } from "@/components/roster/RosterGroup";
import { TeamBoard } from "@/components/roster/TeamBoard";
import { TeamTiles } from "@/components/roster/TeamTiles";
import { WinsCard } from "@/components/roster/WinsCard";
import { useRoster, type RosterEntry } from "@/components/roster/useRoster";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { formatMiles, toISODate } from "@/lib/mileage";
import { useTeam } from "@/lib/TeamContext";

const ATTENTION_LIMIT = 5;

export function CoachRoster() {
  const { error, createAthlete, refresh } = useAppData();
  const { error: teamError, refresh: refreshTeam } = useTeam();
  const roster = useRoster();
  const [addVisible, setAddVisible] = useState(false);

  const attention = roster.filter((entry) => entry.status.needsAttention);
  const today = toISODate(new Date());
  const planned = roster.reduce((total, entry) => total + entry.plannedMiles, 0);
  const completed = roster.reduce((total, entry) => total + entry.completedMiles, 0);
  const openAthlete = (id: string, date?: string) => router.push({ pathname: "/coach/home/athlete/[id]", params: date ? { id, date } : { id } });
  const openEntry = (entry: RosterEntry) => openAthlete(entry.athlete.id, entry.status.date);

  return (
    <>
      <Screen
        wide
        title="Athletes"
        subtitle={roster.length ? `This week · ${formatMiles(completed)} of ${formatMiles(planned)} mi` : undefined}
        trailing={<HeaderButton symbol label="+" accessibilityLabel="Add athlete" onPress={() => setAddVisible(true)} />}
        onRefresh={refresh ? async () => { await Promise.all([refresh(), refreshTeam()]); } : undefined}
      >
        <ErrorNotice message={error ?? teamError} />
        {roster.length ? (
          <>
            <TeamTiles entries={roster} today={today} onOpen={openAthlete} />
            <TeamBoard entries={roster} today={today} onOpen={openAthlete} />
            <RosterGroup title="Needs attention" entries={attention} limit={ATTENTION_LIMIT} onSelect={openEntry} />
            <ReleaseCard entries={roster} />
            <WinsCard entries={roster} onSelect={(entry) => openAthlete(entry.athlete.id, entry.win?.workout?.date)} />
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
