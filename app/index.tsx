import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { AthleteCard } from "@/components/roster/AthleteCard";
import { useAppData } from "@/lib/AppContext";
import { formatMiles, getWeekDates, mileageBetween, toISODate } from "@/lib/mileage";
import type { Athlete } from "@/types";

type RosterLayout = "grid" | "list";

function RosterViewSwitcher({ value, onChange }: { value: RosterLayout; onChange: (layout: RosterLayout) => void }) {
  return (
    <View className="flex-row rounded-xl bg-[#E9ECE5] p-1">
      {(["grid", "list"] as const).map((layout) => {
        const selected = value === layout;
        const iconColor = selected ? "#245B45" : "#6F7C74";
        return (
          <Pressable
            key={layout}
            accessibilityRole="tab"
            accessibilityLabel={`${layout === "grid" ? "Grid" : "List"} view`}
            accessibilityState={{ selected }}
            onPress={() => onChange(layout)}
            className="h-9 w-10 items-center justify-center rounded-lg"
            style={selected ? styles.selectedRosterTab : undefined}
          >
            {layout === "grid" ? (
              <View className="gap-[2px]">
                <View className="flex-row gap-[2px]">
                  <View className="h-[5px] w-[5px] rounded-[1px]" style={{ backgroundColor: iconColor }} />
                  <View className="h-[5px] w-[5px] rounded-[1px]" style={{ backgroundColor: iconColor }} />
                </View>
                <View className="flex-row gap-[2px]">
                  <View className="h-[5px] w-[5px] rounded-[1px]" style={{ backgroundColor: iconColor }} />
                  <View className="h-[5px] w-[5px] rounded-[1px]" style={{ backgroundColor: iconColor }} />
                </View>
              </View>
            ) : (
              <View className="gap-[3px]">
                <View className="h-[2px] w-4 rounded-full" style={{ backgroundColor: iconColor }} />
                <View className="h-[2px] w-4 rounded-full" style={{ backgroundColor: iconColor }} />
                <View className="h-[2px] w-4 rounded-full" style={{ backgroundColor: iconColor }} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  selectedRosterTab: {
    backgroundColor: "#FFFFFF"
  }
});

function AccessScreen() {
  const { signIn, signUp, error: appError } = useAppData();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (creating) await signUp(email.trim(), password);
      else await signIn(email.trim(), password);
      if (creating) setNotice("Account created. If email confirmation is enabled, check your inbox before signing in.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to authenticate.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F6F1", overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} contentContainerClassName="flex-grow justify-center px-6 py-10">
        <View className="mx-auto w-full max-w-md">
          <View className="mb-8 h-14 w-14 items-center justify-center rounded-2xl bg-forest">
            <Text className="text-2xl text-white">↗</Text>
          </View>
          <Text className="text-3xl font-bold text-ink">{creating ? "Create your coach account" : "Welcome back"}</Text>
          <Text className="mt-3 text-base leading-6 text-muted">Sign in to manage your roster and training schedules.</Text>
          <Text className="mb-2 mt-8 text-sm font-semibold text-ink">Email</Text>
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" className="h-14 rounded-2xl border border-[#E1E5DD] bg-white px-4 text-ink" />
          <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Password</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry className="h-14 rounded-2xl border border-[#E1E5DD] bg-white px-4 text-ink" />
          {error || appError ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-600">{error ?? appError}</Text> : null}
          {notice ? <Text accessibilityRole="alert" className="mt-3 text-sm text-forest">{notice}</Text> : null}
          <Pressable disabled={busy} onPress={() => void submit()} className="mt-6 h-14 items-center justify-center rounded-full bg-forest">
            <Text className="font-semibold text-white">{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}</Text>
          </Pressable>
          <Pressable onPress={() => { setCreating(!creating); setError(null); }} className="mt-5 items-center py-2">
            <Text className="text-sm font-semibold text-forest">{creating ? "Already have an account? Sign in" : "New to Stride? Create an account"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function RosterScreen() {
  const { athletes, workouts, session, loading, error, demoMode, signOut, createAthlete } = useAppData();
  const { width } = useWindowDimensions();
  const [addVisible, setAddVisible] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [rosterLayout, setRosterLayout] = useState<RosterLayout>("grid");
  const columns = width >= 1536 ? 6 : width >= 1280 ? 5 : width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const today = toISODate(new Date());
  const weekDates = getWeekDates(today);
  const weeklyTotal = useMemo(() => mileageBetween(workouts, weekDates[0], weekDates[6]), [workouts, weekDates]);

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#245B45" /></View>;
  }
  if (!demoMode && !session) return <AccessScreen />;

  const athleteWeeklyMiles = (athleteId: string) => mileageBetween(
    workouts.filter((workout) => workout.athlete_id === athleteId),
    weekDates[0],
    weekDates[6]
  );
  const openAthlete = (athlete: Athlete) => router.push({ pathname: "/athlete/[id]", params: { id: athlete.id } });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F6F1", overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} contentContainerClassName="mx-auto w-full max-w-7xl px-5 pb-12 pt-4 sm:px-8 sm:pt-8">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-forest">
              <Text className="text-lg text-white">↗</Text>
            </View>
            <Text className="text-lg font-bold text-ink">stride<Text className="font-medium text-muted"> / coach</Text></Text>
          </View>
          {session ? (
            <Pressable onPress={() => {
              setAccountError(null);
              void signOut().catch((caught: unknown) => setAccountError(caught instanceof Error ? caught.message : "Unable to sign out."));
            }} className="rounded-full border border-[#E1E5DD] bg-white px-4 py-2">
              <Text className="text-sm font-semibold text-muted">Sign out</Text>
            </Pressable>
          ) : null}
        </View>

        {demoMode ? (
          <View className="mt-6 rounded-2xl border border-[#DDE8D2] bg-[#EEF5E7] px-4 py-3">
            <Text className="text-sm font-semibold text-forest">Local demo mode</Text>
            <Text className="mt-1 text-xs leading-5 text-[#526458]">Changes are saved on this device. Add Supabase credentials to use your coach account and sync data.</Text>
          </View>
        ) : null}

        <View className="mt-9 flex-col justify-between gap-5 md:flex-row md:items-end">
          <View>
            <Text className="text-sm font-semibold uppercase tracking-[2px] text-forest">Your coaching desk</Text>
            <Text className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">Athletes</Text>
            <Text className="mt-2 text-base text-muted">A clear view of who's running, and what's next.</Text>
          </View>
          <Pressable onPress={() => setAddVisible(true)} className="h-12 flex-row items-center justify-center gap-2 self-start rounded-full bg-forest px-5 active:opacity-80">
            <Text className="text-xl text-white">＋</Text>
            <Text className="font-semibold text-white">Add athlete</Text>
          </Pressable>
        </View>

        {error ? (
          <View className="mt-7 rounded-2xl border border-red-200 bg-red-50 p-4">
            <Text className="font-semibold text-red-800">Couldn't load coaching data</Text>
            <Text className="mt-1 text-sm leading-5 text-red-700">{error}</Text>
          </View>
        ) : null}
        {accountError ? <Text accessibilityRole="alert" className="mt-4 text-sm text-red-700">{accountError}</Text> : null}

        <View className="mt-8 flex-row flex-wrap gap-3">
          <View className="min-w-[145px] rounded-2xl border border-[#E6E9E1] bg-white px-5 py-4">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted">On your roster</Text>
            <Text className="mt-1 text-2xl font-bold text-ink">{athletes.length}</Text>
          </View>
          <View className="min-w-[145px] rounded-2xl border border-[#E6E9E1] bg-white px-5 py-4">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted">Planned this week</Text>
            <Text className="mt-1 text-2xl font-bold text-ink">{formatMiles(weeklyTotal)} <Text className="text-base font-medium text-muted">mi</Text></Text>
          </View>
        </View>

        <View className="mb-4 mt-9 flex-row items-end justify-between gap-3">
          <View>
            <Text className="text-xl font-bold text-ink">Your roster</Text>
            <Text className="mt-1 text-sm text-muted">Select an athlete to plan their week.</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Text className="text-sm font-medium text-muted">{athletes.length} {athletes.length === 1 ? "athlete" : "athletes"}</Text>
            <RosterViewSwitcher value={rosterLayout} onChange={setRosterLayout} />
          </View>
        </View>

        {athletes.length ? rosterLayout === "grid" ? (
          <FlatList
            key={columns}
            data={athletes}
            numColumns={columns}
            scrollEnabled={false}
            columnWrapperStyle={{ gap: 14 }}
            contentContainerStyle={{ gap: 14 }}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View className="min-w-0 flex-1">
                <AthleteCard athlete={item} weeklyMiles={athleteWeeklyMiles(item.id)} onPress={() => openAthlete(item)} />
              </View>
            )}
          />
        ) : (
          <View className="gap-[10px]">
            {athletes.map((athlete) => (
              <View key={athlete.id} className="w-full">
                <AthleteCard
                  athlete={athlete}
                  weeklyMiles={athleteWeeklyMiles(athlete.id)}
                  onPress={() => openAthlete(athlete)}
                  layout="list"
                />
              </View>
            ))}
          </View>
        ) : (
          <View className="items-center rounded-3xl border border-dashed border-[#CDD5CB] bg-white px-6 py-12">
            <Text className="text-lg font-bold text-ink">Your roster starts here</Text>
            <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-muted">Add your first athlete and start planning training together.</Text>
            <Pressable onPress={() => setAddVisible(true)} className="mt-5 rounded-full bg-lime px-5 py-3">
              <Text className="font-semibold text-ink">Add your first athlete</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      <AddAthleteModal visible={addVisible} onClose={() => setAddVisible(false)} onSave={createAthlete} />
    </SafeAreaView>
  );
}
