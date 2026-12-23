import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFonts } from "expo-font";
import { router } from "expo-router";
import { useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { AthleteCard } from "@/components/roster/AthleteCard";
import { AthleteHome } from "@/components/athlete/AthleteHome";
import { useAppData } from "@/lib/AppContext";
import { formatMiles, getWeekDates, mileageBetween, toISODate } from "@/lib/mileage";
import type { AccountRole, Athlete } from "@/types";

type RosterLayout = "grid" | "list";

function RosterViewSwitcher({ value, onChange }: { value: RosterLayout; onChange: (layout: RosterLayout) => void }) {
  return (
    <View className="flex-row rounded-xl bg-[#F4E8EF] p-1">
      {(["grid", "list"] as const).map((layout) => {
        const selected = value === layout;
        const iconColor = selected ? "#701A50" : "#806D78";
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

function RariMark({ size, fontLoaded }: { size: number; fontLoaded: boolean }) {
  return (
    <Text
      accessibilityLabel="rari running"
      style={{
        color: "#FFFFFF",
        fontFamily: fontLoaded ? "RariGaramondMark" : "Georgia",
        fontSize: size * 0.9,
        fontWeight: fontLoaded ? undefined : "bold",
        fontStyle: fontLoaded ? undefined : "italic",
        lineHeight: size,
        transform: [{ scaleX: 0.8 }]
      }}
    >
      r
    </Text>
  );
}

function AccessScreen({ fontLoaded }: { fontLoaded: boolean }) {
  const { signIn, signUp, error: appError } = useAppData();
  const [selectedRole, setSelectedRole] = useState<AccountRole>("coach");
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (creating && selectedRole === "athlete" && !inviteCode.trim()) {
      setError("Enter the one-time invite code from your coach.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (creating) {
        const signedIn = await signUp(
          email.trim(),
          password,
          selectedRole,
          selectedRole === "athlete" ? inviteCode : undefined
        );
        setNotice(signedIn
          ? selectedRole === "athlete" ? "Your athlete profile is ready." : "Your coach account is ready."
          : selectedRole === "athlete"
            ? "Account created. Check your email to confirm, then sign in as an athlete and enter your invite code to finish setup."
            : "Account created. Check your email to confirm, then sign in as a coach.");
      } else {
        await signIn(email.trim(), password, selectedRole);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to authenticate.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF7FA", overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} contentContainerClassName="flex-grow justify-center px-6 py-10">
        <View className="mx-auto w-full max-w-md">
          <View className="mb-8 h-14 w-14 items-center justify-center rounded-2xl bg-magenta">
            <RariMark size={56} fontLoaded={fontLoaded} />
          </View>
          <Text className="text-3xl font-bold text-ink">{creating ? selectedRole === "athlete" ? "Join your team" : "Create your coach account" : "Welcome back"}</Text>
          <Text className="mt-3 text-base leading-6 text-muted">{creating && selectedRole === "athlete" ? "Create an account with the one-time invite code from your coach." : selectedRole === "athlete" ? "Sign in to view your coach's training schedule." : "Sign in to manage your coaching roster and schedule."}</Text>
          <View className="mt-6 flex-row rounded-full bg-[#F4E8EF] p-1">
            {(["coach", "athlete"] as const).map((role) => (
              <Pressable
                key={role}
                accessibilityRole="tab"
                accessibilityState={{ selected: selectedRole === role }}
                onPress={() => { setSelectedRole(role); setError(null); setNotice(null); }}
                className={`flex-1 items-center rounded-full py-2 ${selectedRole === role ? "bg-white" : ""}`}
              >
                <Text className={`text-sm font-semibold capitalize ${selectedRole === role ? "text-ink" : "text-muted"}`}>{role}</Text>
              </Pressable>
            ))}
          </View>
          {creating && selectedRole === "athlete" ? (
            <>
              <Text className="mb-2 mt-6 text-sm font-semibold text-ink">Invite code</Text>
              <TextInput
                value={inviteCode}
                onChangeText={setInviteCode}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Paste the code from your coach"
                className="h-14 rounded-2xl border border-[#EBDCE5] bg-white px-4 font-mono text-ink"
              />
            </>
          ) : null}
          <Text className="mb-2 mt-8 text-sm font-semibold text-ink">Email</Text>
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" className="h-14 rounded-2xl border border-[#EBDCE5] bg-white px-4 text-ink" />
          <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Password</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry className="h-14 rounded-2xl border border-[#EBDCE5] bg-white px-4 text-ink" />
          {error || appError ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-600">{error ?? appError}</Text> : null}
          {notice ? <Text accessibilityRole="alert" className="mt-3 text-sm text-magenta">{notice}</Text> : null}
          <Pressable disabled={busy} onPress={() => void submit()} className="mt-6 h-14 items-center justify-center rounded-full bg-magenta">
            <Text className="font-semibold text-white">{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}</Text>
          </Pressable>
          <Pressable onPress={() => { setCreating(!creating); setError(null); setNotice(null); }} className="mt-5 items-center py-2">
            <Text className="text-sm font-semibold text-magenta">{creating ? "Already have an account? Sign in" : "New to Rari? Create an account"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function AccountSetupScreen({ message }: { message: string }) {
  const { redeemAthleteInvite, signOut, accountRoles, setActiveRole } = useAppData();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leaveAccount = async () => {
    try {
      await signOut();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign out.");
    }
  };

  const redeem = async () => {
    if (!code.trim()) {
      setError("Enter the one-time invite code from your coach.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await redeemAthleteInvite(code);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to redeem this invite.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 justify-center bg-canvas px-6">
      <View className="mx-auto w-full max-w-md">
        <Text className="text-2xl font-bold text-ink">Finish athlete setup</Text>
        <Text className="mt-3 text-sm leading-5 text-muted">{message}</Text>
        <Text className="mb-2 mt-6 text-sm font-semibold text-ink">Invite code</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Paste the code from your coach"
          className="h-14 rounded-2xl border border-[#EBDCE5] bg-white px-4 font-mono text-ink"
        />
        {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-red-600">{error}</Text> : null}
        <Pressable disabled={busy} onPress={() => void redeem()} className="mt-5 h-12 items-center justify-center rounded-full bg-magenta">
          <Text className="font-semibold text-white">{busy ? "Connecting…" : "Connect athlete profile"}</Text>
        </Pressable>
        <Pressable onPress={() => void leaveAccount()} className="mt-4 items-center py-2">
          <Text className="text-sm font-semibold text-muted">Sign out</Text>
        </Pressable>
        {accountRoles.includes("coach") ? (
          <Pressable onPress={() => void setActiveRole("coach").catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to switch workspace."))} className="mt-2 items-center py-2">
            <Text className="text-sm font-semibold text-magenta">Switch to coach workspace</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export default function RosterScreen() {
  const [fontLoaded, fontError] = useFonts({
    RariGaramondMark: require("../assets/fonts/StempelGaramondLTStd-BoldItalic.otf")
  });
  const { athletes, workouts, athleteProfile, accountRoles, activeRole, setActiveRole, session, loading, error, demoMode, signOut, createAthlete } = useAppData();
  const { width } = useWindowDimensions();
  const [addVisible, setAddVisible] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [rosterLayout, setRosterLayout] = useState<RosterLayout>("grid");
  const columns = width >= 1536 ? 6 : width >= 1280 ? 5 : width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const today = toISODate(new Date());
  const weekDates = getWeekDates(today);
  const weeklyTotal = useMemo(() => mileageBetween(workouts, weekDates[0], weekDates[6]), [workouts, weekDates]);

  useEffect(() => {
    if (fontError) console.error("Unable to load the Rari wordmark font.", fontError);
  }, [fontError]);

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#701A50" /></View>;
  }
  if (!demoMode && !session) return <AccessScreen fontLoaded={fontLoaded} />;
  if (activeRole === "athlete") {
    if (athleteProfile) return <AthleteHome />;
    return <AccountSetupScreen message={error ?? "Connect the one-time invite code from your coach to open your athlete workspace."} />;
  }

  const athleteWeeklyMiles = (athleteId: string) => mileageBetween(
    workouts.filter((workout) => workout.athlete_id === athleteId),
    weekDates[0],
    weekDates[6]
  );
  const openAthlete = (athlete: Athlete) => router.push({ pathname: "/athlete/[id]", params: { id: athlete.id } });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF7FA", overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} contentContainerClassName="mx-auto w-full max-w-7xl px-5 pb-12 pt-4 sm:px-8 sm:pt-8">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-magenta">
              <RariMark size={40} fontLoaded={fontLoaded} />
            </View>
            <Text className="text-lg font-bold text-ink">rari<Text className="font-medium text-muted"> / coach</Text></Text>
          </View>
          {session ? (
            <View className="flex-row items-center gap-2">
              {accountRoles.includes("athlete") ? (
                <Pressable onPress={() => void setActiveRole("athlete").catch((caught: unknown) => setAccountError(caught instanceof Error ? caught.message : "Unable to switch workspace."))} className="rounded-full border border-[#EBDCE5] bg-white px-4 py-2">
                  <Text className="text-sm font-semibold text-magenta">Athlete workspace</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => {
                setAccountError(null);
                void signOut().catch((caught: unknown) => setAccountError(caught instanceof Error ? caught.message : "Unable to sign out."));
              }} className="rounded-full border border-[#EBDCE5] bg-white px-4 py-2">
                <Text className="text-sm font-semibold text-muted">Sign out</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {demoMode ? (
          <View className="mt-6 rounded-2xl border border-[#F3D5E4 ] bg-[#FFF0F7] px-4 py-3">
            <Text className="text-sm font-semibold text-magenta">Local demo mode</Text>
            <Text className="mt-1 text-xs leading-5 text-[#765D6D]">Changes are saved on this device. Add Supabase credentials to use your coach account and sync data.</Text>
          </View>
        ) : null}

        <View className="mt-9 flex-col justify-between gap-5 md:flex-row md:items-end">
          <View>
            <Text className="text-sm font-semibold uppercase tracking-[2px] text-magenta">Your coaching desk</Text>
            <Text className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">Athletes</Text>
            <Text className="mt-2 text-base text-muted">A clear view of who's running, and what's next.</Text>
          </View>
          <Pressable onPress={() => setAddVisible(true)} className="h-12 flex-row items-center justify-center gap-2 self-start rounded-full bg-magenta px-5 active:opacity-80">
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
          <View className="min-w-[145px] rounded-2xl border border-[#F0E2EA] bg-white px-5 py-4">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted">On your roster</Text>
            <Text className="mt-1 text-2xl font-bold text-ink">{athletes.length}</Text>
          </View>
          <View className="min-w-[145px] rounded-2xl border border-[#F0E2EA] bg-white px-5 py-4">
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
          <View className="items-center rounded-3xl border border-dashed border-[#E5C8D7] bg-white px-6 py-12">
            <Text className="text-lg font-bold text-ink">Your roster starts here</Text>
            <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-muted">Add your first athlete and start planning training together.</Text>
            <Pressable onPress={() => setAddVisible(true)} className="mt-5 rounded-full bg-hot-pink px-5 py-3">
              <Text className="font-semibold text-ink">Add your first athlete</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      <AddAthleteModal visible={addVisible} onClose={() => setAddVisible(false)} onSave={createAthlete} />
    </SafeAreaView>
  );
}
