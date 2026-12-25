import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useFonts } from "expo-font";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppData } from "@/lib/AppContext";
import { useTheme } from "@/theme";
import type { AccountRole } from "@/types";
import { getErrorMessage } from "@/lib/errors";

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
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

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
      setError(getErrorMessage(caught, "Unable to authenticate."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="bg-canvas" style={{ flex: 1, overflow: Platform.OS === "web" ? "scroll" : "visible" }}>
      <ScrollView style={{ flex: 1 }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerClassName="flex-grow justify-center px-6 py-10">
        <View className="mx-auto w-full max-w-md">
          <View className="mb-8 h-14 w-14 items-center justify-center rounded-2xl bg-primary">
            <RariMark size={56} fontLoaded={fontLoaded} />
          </View>
          <Text className="text-3xl font-bold text-ink">{creating ? selectedRole === "athlete" ? "Join your team" : "Create your coach account" : "Welcome back"}</Text>
          <Text className="mt-3 text-base leading-6 text-muted">{creating && selectedRole === "athlete" ? "Create an account with the one-time invite code from your coach." : selectedRole === "athlete" ? "Sign in to view your coach's training schedule." : "Sign in to manage your coaching roster and schedule."}</Text>
          <View className="mt-6 flex-row rounded-full bg-control p-1">
            {(["coach", "athlete"] as const).map((role) => (
              <Pressable
                key={role}
                accessibilityRole="tab"
                accessibilityState={{ selected: selectedRole === role }}
                onPress={() => { setSelectedRole(role); setError(null); setNotice(null); }}
                className={`flex-1 items-center rounded-full py-2 ${selectedRole === role ? "bg-raised" : ""}`}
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
                className="h-14 rounded-2xl border border-line-strong bg-surface px-4 font-mono text-ink"
              />
            </>
          ) : null}
          <Text className="mb-2 mt-8 text-sm font-semibold text-ink">Email</Text>
          <TextInput value={email} onChangeText={setEmail} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordInput.current?.focus()} autoCapitalize="none" keyboardType="email-address" className="h-14 rounded-2xl border border-line-strong bg-surface px-4 text-ink" />
          <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Password</Text>
          <TextInput ref={passwordInput} value={password} onChangeText={setPassword} returnKeyType="go" onSubmitEditing={() => { if (!busy) void submit(); }} secureTextEntry className="h-14 rounded-2xl border border-line-strong bg-surface px-4 text-ink" />
          {error || appError ? <Text accessibilityRole="alert" className="mt-3 text-sm text-danger">{error ?? appError}</Text> : null}
          {notice ? <Text accessibilityRole="alert" className="mt-3 text-sm text-accent">{notice}</Text> : null}
          <Pressable disabled={busy} onPress={() => void submit()} className="mt-6 h-14 items-center justify-center rounded-full bg-primary">
            <Text className="font-semibold text-white">{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}</Text>
          </Pressable>
          <Pressable onPress={() => { setCreating(!creating); setError(null); setNotice(null); }} className="mt-5 items-center py-2">
            <Text className="text-sm font-semibold text-accent">{creating ? "Already have an account? Sign in" : "New to Rari? Create an account"}</Text>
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
      setError(getErrorMessage(caught, "Unable to sign out."));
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
      setError(getErrorMessage(caught, "Unable to redeem this invite."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerClassName="flex-grow justify-center px-6 py-10">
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
          className="h-14 rounded-2xl border border-line-strong bg-surface px-4 font-mono text-ink"
        />
        {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-danger">{error}</Text> : null}
        <Pressable disabled={busy} onPress={() => void redeem()} className="mt-5 h-12 items-center justify-center rounded-full bg-primary">
          <Text className="font-semibold text-white">{busy ? "Connecting…" : "Connect athlete profile"}</Text>
        </Pressable>
        <Pressable onPress={() => void leaveAccount()} className="mt-4 items-center py-2">
          <Text className="text-sm font-semibold text-muted">Sign out</Text>
        </Pressable>
        {accountRoles.includes("coach") ? (
          <Pressable onPress={() => void setActiveRole("coach").catch((caught: unknown) => setError(getErrorMessage(caught, "Unable to switch workspace.")))} className="mt-2 items-center py-2">
            <Text className="text-sm font-semibold text-accent">Switch to coach workspace</Text>
          </Pressable>
        ) : null}
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function EntryScreen() {
  const theme = useTheme();
  const [fontLoaded, fontError] = useFonts({
    RariGaramondMark: require("../assets/fonts/StempelGaramondLTStd-BoldItalic.otf")
  });
  const { athleteProfile, activeRole, session, loading, error, demoMode } = useAppData();

  useEffect(() => {
    if (fontError) console.error("Unable to load the Rari wordmark font.", fontError);
  }, [fontError]);

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color={theme.accent} /></View>;
  }
  if (!demoMode && !session) return <AccessScreen fontLoaded={fontLoaded} />;
  if (activeRole === "athlete") {
    if (athleteProfile) return <Redirect href="/athlete/today" />;
    return <AccountSetupScreen message={error ?? "Connect the one-time invite code from your coach to open your athlete workspace."} />;
  }

  return <Redirect href="/coach/home" />;
}
