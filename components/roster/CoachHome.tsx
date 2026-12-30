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
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { fromISODate, toISODate } from "@/lib/mileage";
import { useTeam } from "@/lib/TeamContext";

const ATTENTION_LIMIT = 3;

export function CoachRoster() {
  const { error, createAthlete, refresh } = useAppData();
  const { error: teamError, refresh: refreshTeam } = useTeam();
  const roster = useRoster();
  const [addVisible, setAddVisible] = useState(false);

  const attention = roster.filter((entry) => entry.status.needsAttention);
  const today = toISODate(new Date());
  const openAthlete = (id: string, date?: string) => router.push({ pathname: "/coach/home/athlete/[id]", params: date ? { id, date } : { id } });
  const openEntry = (entry: RosterEntry) => openAthlete(entry.athlete.id, entry.status.date);

  return (
    <>
      <Screen
        wide
        title="Today"
        subtitle={fromISODate(today).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
        onRefresh={refresh ? async () => { await Promise.all([refresh(), refreshTeam()]); } : undefined}
      >
        <ErrorNotice message={error ?? teamError} />
        {roster.length ? (
          <>
            <RosterGroup title="Needs attention" entries={attention} limit={ATTENTION_LIMIT} onSelect={openEntry} />
            <TeamTiles entries={roster} today={today} onOpen={openAthlete} />
            <TeamBoard entries={roster} today={today} onOpen={openAthlete} />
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
