import { useState } from "react";
import { Text, TextInput } from "react-native";
import { router } from "expo-router";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { RosterGroup } from "@/components/roster/RosterGroup";
import { useRoster } from "@/components/roster/useRoster";
import { HeaderButton } from "@/components/ui/HeaderButton";
import { Screen } from "@/components/ui/Screen";
import { useAppData } from "@/lib/AppContext";
import { useTheme } from "@/theme";

/** Everyone the coach works with, with search and a button to add someone. */
export function AthleteList() {
  const { createAthlete, refresh } = useAppData();
  const [addVisible, setAddVisible] = useState(false);
  const roster = useRoster();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const matches = roster
    .filter((entry) => entry.athlete.name.toLocaleLowerCase().includes(term))
    .sort((a, b) => a.athlete.name.localeCompare(b.athlete.name));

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
            className="h-12 rounded-2xl border border-line-strong bg-surface px-4 text-base text-ink"
          />
        ) : undefined}
      >
        {matches.length ? (
          <RosterGroup entries={matches} onSelect={({ athlete: { id } }) => router.push({ pathname: "/coach/athletes/athlete/[id]", params: { id } })} />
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
