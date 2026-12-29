import { useState } from "react";
import { Text, TextInput } from "react-native";
import { router } from "expo-router";
import { RosterGroup } from "@/components/roster/RosterGroup";
import { useRoster } from "@/components/roster/useRoster";
import { Screen } from "@/components/ui/Screen";
import { useTheme } from "@/theme";

export function AthleteSearch() {
  const roster = useRoster();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const matches = roster
    .filter((entry) => entry.athlete.name.toLocaleLowerCase().includes(term))
    .sort((a, b) => a.athlete.name.localeCompare(b.athlete.name));

  return (
    <Screen
      wide
      title="Search"
      toolbar={(
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Athlete name"
          placeholderTextColor={theme.muted}
          autoCapitalize="words"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          accessibilityLabel="Search athletes by name"
          className="h-12 rounded-2xl border border-line-strong bg-surface px-4 text-base text-ink"
        />
      )}
    >
      {matches.length ? (
        <RosterGroup entries={matches} onSelect={({ athlete: { id } }) => router.push({ pathname: "/coach/search/athlete/[id]", params: { id } })} />
      ) : (
        <Text className="mt-6 text-center text-base text-muted">
          {roster.length ? `No athletes match “${query.trim()}”.` : "Athletes you add will show up here."}
        </Text>
      )}
    </Screen>
  );
}
