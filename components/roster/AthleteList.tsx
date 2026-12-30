import { useState } from "react";
import { Text, TextInput } from "react-native";
import { router } from "expo-router";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { RosterList } from "@/components/roster/RosterList";
import { useRoster } from "@/components/roster/useRoster";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { toISODate } from "@/lib/mileage";
import { useTheme } from "@/theme";

/** Everyone the coach works with, with search and a button to add someone. */
export function AthleteList() {
  const { createAthlete, refresh } = useAppData();
  const [addVisible, setAddVisible] = useState(false);
  const roster = useRoster();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const openAthlete = (id: string, date?: string) => router.push({ pathname: "/coach/athletes/athlete/[id]", params: date ? { id, date } : { id } });
  const matches = roster.filter((entry) => entry.athlete.name.toLocaleLowerCase().includes(term));

  return (
    <>
      <Screen
        wide
        title="Athletes"
        trailing={<HeaderButton symbol label="+" accessibilityLabel="Add athlete" onPress={() => setAddVisible(true)} />}
        onRefresh={refresh}
        toolbar={roster.length ? (
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name"
            placeholderTextColor={theme.muted}
            autoCapitalize="words"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel="Search athletes by name"
            className="min-h-12 rounded-2xl border border-line-strong bg-surface px-4 text-[16px] text-ink"
          />
        ) : undefined}
      >
        {matches.length ? (
          <RosterList entries={matches} today={toISODate(new Date())} onOpen={openAthlete} />
        ) : (
          <Text className="mt-6 text-center text-base text-muted">
            {roster.length ? `No athletes match “${query.trim()}”.` : "Tap + to add your first athlete."}
          </Text>
        )}
      </Screen>
      <AddAthleteModal visible={addVisible} onClose={() => setAddVisible(false)} onSave={createAthlete} />
    </>
  );
}
