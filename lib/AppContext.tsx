import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import type { Session } from "@supabase/supabase-js";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AccountRole, Athlete, LocalData, Workout } from "@/types";
import { toISODate } from "@/lib/mileage";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { uploadCompressedAvatar } from "@/lib/avatarStorage";

const STORAGE_KEY = "@stride-coach/local-data-v1";
const DEMO_SEED_VERSION_KEY = "@stride-coach/demo-seed-version";
const DEMO_SEED_VERSION = "month-v1";
const PENDING_ATHLETE_INVITE_KEY = "@stride-coach/pending-athlete-invite";
const PENDING_ACCOUNT_ROLE_KEY = "@stride-coach/pending-account-role";
const ACTIVE_ACCOUNT_ROLE_KEY = "@stride-coach/active-account-role:";

interface AppContextValue {
  athletes: Athlete[];
  workouts: Workout[];
  athleteProfile: Athlete | null;
  athleteWorkouts: Workout[];
  accountRoles: AccountRole[];
  activeRole: AccountRole;
  session: Session | null;
  loading: boolean;
  error: string | null;
  demoMode: boolean;
  signIn: (email: string, password: string, role: AccountRole) => Promise<void>;
  signUp: (email: string, password: string, role: AccountRole, inviteCode?: string) => Promise<boolean>;
  setActiveRole: (role: AccountRole) => Promise<void>;
  redeemAthleteInvite: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
  createAthlete: (name: string) => Promise<void>;
  createAthleteInvite: (athleteId: string) => Promise<string>;
  updateAvatar: (athleteId: string, uri: string, width: number, height: number) => Promise<void>;
  saveWorkout: (athleteId: string, date: string, plannedMiles: number, notes: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeDemoData(): LocalData {
  const today = toISODate(new Date());
  const athletes: Athlete[] = [
    { id: "demo-1", name: "Jordan Lee", avatar_url: null },
    { id: "demo-2", name: "Maya Chen", avatar_url: null },
    { id: "demo-3", name: "Elliot Brooks", avatar_url: null },
    { id: "demo-4", name: "Sam Rivera", avatar_url: null }
  ];
  return { athletes, workouts: makeMonthlyDemoWorkouts(athletes, today) };
}

function makeMonthlyDemoWorkouts(athletes: Athlete[], referenceDate: string): Workout[] {
  const date = new Date(`${referenceDate}T00:00:00`);
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const schedules = [
    { weekdays: [0, 2, 4, 6], miles: [4, 5, 4, 8] },
    { weekdays: [1, 3, 5], miles: [3, 5, 7] },
    { weekdays: [0, 3, 5], miles: [3, 6, 8] },
    { weekdays: [1, 3, 6], miles: [4, 5, 9] }
  ];
  const workouts: Workout[] = [];

  athletes.forEach((athlete, athleteIndex) => {
    const schedule = schedules[athleteIndex % schedules.length];
    const notes = schedule.weekdays.length === 3
      ? ["Easy conversational run.", "Steady aerobic run.", "Long run; build gradually and keep the effort relaxed."]
      : ["Easy conversational run.", "Steady aerobic run.", "Recovery pace; keep it comfortable.", "Long run; build gradually and keep the effort relaxed."];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const workoutDate = new Date(year, month, day);
      const weekday = (workoutDate.getDay() + 6) % 7;
      const workoutIndex = schedule.weekdays.indexOf(weekday);
      if (workoutIndex === -1) continue;

      const isoDate = toISODate(workoutDate);
      workouts.push({
        id: `demo-${athlete.id}-${isoDate}`,
        athlete_id: athlete.id,
        date: isoDate,
        planned_miles: schedule.miles[workoutIndex],
        notes: notes[workoutIndex]
      });
    }
  });

  return workouts;
}

async function loadDemoData(): Promise<LocalData> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = makeDemoData();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    await AsyncStorage.setItem(DEMO_SEED_VERSION_KEY, DEMO_SEED_VERSION);
    return seed;
  }

  const parsed: unknown = JSON.parse(raw);
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("athletes" in parsed) ||
    !Array.isArray(parsed.athletes) ||
    !("workouts" in parsed) ||
    !Array.isArray(parsed.workouts)
  ) {
    throw new Error("Saved demo data is invalid. Clear app storage to start a fresh demo.");
  }

  const data = parsed as LocalData;
  const seedVersion = await AsyncStorage.getItem(DEMO_SEED_VERSION_KEY);
  if (seedVersion === DEMO_SEED_VERSION) return data;

  const existingWorkoutDates = new Set(data.workouts.map((workout) => `${workout.athlete_id}:${workout.date}`));
  const missingWorkouts = makeMonthlyDemoWorkouts(data.athletes, toISODate(new Date()))
    .filter((workout) => !existingWorkoutDates.has(`${workout.athlete_id}:${workout.date}`));
  const updatedData = { ...data, workouts: [...data.workouts, ...missingWorkouts] };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData));
  await AsyncStorage.setItem(DEMO_SEED_VERSION_KEY, DEMO_SEED_VERSION);
  return updatedData;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [athleteProfile, setAthleteProfile] = useState<Athlete | null>(null);
  const [athleteWorkouts, setAthleteWorkouts] = useState<Workout[]>([]);
  const [accountRoles, setAccountRoles] = useState<AccountRole[]>(["coach"]);
  const [activeRole, setActiveRoleState] = useState<AccountRole>("coach");
  const optimisticWorkoutId = useRef(0);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSupabaseData = useCallback(async (userId: string) => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [pendingInvite, pendingRole, savedRole, initialRoleResult] = await Promise.all([
        AsyncStorage.getItem(PENDING_ATHLETE_INVITE_KEY),
        AsyncStorage.getItem(PENDING_ACCOUNT_ROLE_KEY),
        AsyncStorage.getItem(`${ACTIVE_ACCOUNT_ROLE_KEY}${userId}`),
        supabase.from("user_roles").select("role").eq("user_id", userId)
      ]);
      if (initialRoleResult.error) throw initialRoleResult.error;
      const roles = new Set<AccountRole>(
        (initialRoleResult.data ?? [])
          .map((item) => item.role)
          .filter((role): role is AccountRole => role === "coach" || role === "athlete")
      );
      const requestedRole: AccountRole =
        pendingRole === "coach" || pendingRole === "athlete"
          ? pendingRole
          : pendingInvite
            ? "athlete"
            : savedRole === "coach" || savedRole === "athlete"
              ? savedRole
              : roles.has("coach") ? "coach" : roles.has("athlete") ? "athlete" : "coach";

      setActiveRoleState(requestedRole);
      if (requestedRole === "coach" && !roles.has("coach")) {
        const { error: roleError } = await supabase.rpc("ensure_coach_role");
        if (roleError) throw roleError;
        roles.add("coach");
      }

      if (pendingInvite) {
        const { error: redeemError } = await supabase.rpc("redeem_athlete_invite", { p_code: pendingInvite });
        if (redeemError) {
          if (redeemError.code === "P0001") await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
          throw redeemError;
        }
        await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
        roles.add("athlete");
      }

      const [coachAthletesResult, ownAthleteResult] = await Promise.all([
        roles.has("coach")
          ? supabase.from("athletes").select("id, coach_id, auth_user_id, name, avatar_url").eq("coach_id", userId).order("name")
          : Promise.resolve({ data: [], error: null }),
        roles.has("athlete")
          ? supabase.from("athletes").select("id, coach_id, auth_user_id, name, avatar_url").eq("auth_user_id", userId).maybeSingle()
          : Promise.resolve({ data: null, error: null })
      ]);
      if (coachAthletesResult.error) throw coachAthletesResult.error;
      if (ownAthleteResult.error) throw ownAthleteResult.error;
      const profile = ownAthleteResult.data as Athlete | null;

      const [coachWorkoutsResult, athleteWorkoutsResult] = await Promise.all([
        roles.has("coach") && coachAthletesResult.data?.length
          ? supabase.from("workouts").select("id, athlete_id, date, planned_miles, notes").in("athlete_id", coachAthletesResult.data.map((athlete) => athlete.id)).order("date")
          : Promise.resolve({ data: [], error: null }),
        profile
          ? supabase.from("workouts").select("id, athlete_id, date, planned_miles, notes").eq("athlete_id", profile.id).order("date")
          : Promise.resolve({ data: [], error: null })
      ]);
      if (coachWorkoutsResult.error) throw coachWorkoutsResult.error;
      if (athleteWorkoutsResult.error) throw athleteWorkoutsResult.error;

      const normalizeWorkouts = (data: typeof coachWorkoutsResult.data) => (data ?? []).map((workout) => ({
        ...workout,
        planned_miles: Number(workout.planned_miles),
        notes: workout.notes ?? ""
      }));
      const roleList = [...roles];
      setAccountRoles(roleList);
      setAthleteProfile(profile);
      setAthletes(coachAthletesResult.data ?? []);
      setWorkouts(normalizeWorkouts(coachWorkoutsResult.data));
      setAthleteWorkouts(normalizeWorkouts(athleteWorkoutsResult.data));
      await AsyncStorage.setItem(`${ACTIVE_ACCOUNT_ROLE_KEY}${userId}`, requestedRole);
      await AsyncStorage.removeItem(PENDING_ACCOUNT_ROLE_KEY);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        if (!isSupabaseConfigured || !supabase) {
          const data = await loadDemoData();
          if (active) {
            setAthletes(data.athletes);
            setWorkouts(data.workouts);
            setAthleteWorkouts([]);
            setAthleteProfile(null);
            setAccountRoles(["coach"]);
            setActiveRoleState("coach");
          }
          return;
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!active) return;
        setSession(data.session);
        if (data.session) await loadSupabaseData(data.session.user.id);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your coaching data.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void initialize();
    if (supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
        if (event === "INITIAL_SESSION") return;
        setSession(nextSession);
        if (nextSession) {
          setTimeout(() => {
            void loadSupabaseData(nextSession.user.id).catch((caught: unknown) => {
              setError(caught instanceof Error ? caught.message : "Unable to load your coaching data.");
              setLoading(false);
            });
          }, 0);
        } else {
          setAthletes([]);
          setWorkouts([]);
          setAthleteWorkouts([]);
          setAthleteProfile(null);
          setAccountRoles([]);
          setActiveRoleState("coach");
          setLoading(false);
        }
      });
      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    }
    return () => {
      active = false;
    };
  }, [loadSupabaseData]);

  const persistDemo = useCallback(async (nextAthletes: Athlete[], nextWorkouts: Workout[]) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ athletes: nextAthletes, workouts: nextWorkouts }));
  }, []);

  const signIn = useCallback(async (email: string, password: string, role: AccountRole) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    await AsyncStorage.setItem(PENDING_ACCOUNT_ROLE_KEY, role);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      await AsyncStorage.removeItem(PENDING_ACCOUNT_ROLE_KEY);
      throw authError;
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, role: AccountRole, inviteCode?: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    await AsyncStorage.setItem(PENDING_ACCOUNT_ROLE_KEY, role);
    if (inviteCode) await AsyncStorage.setItem(PENDING_ATHLETE_INVITE_KEY, inviteCode.trim().toLowerCase());
    const { data, error: authError } = await supabase.auth.signUp({ email, password });
    if (authError) {
      await AsyncStorage.removeItem(PENDING_ACCOUNT_ROLE_KEY);
      if (inviteCode) await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
      throw authError;
    }
    return Boolean(data.session);
  }, []);

  const setActiveRole = useCallback(async (role: AccountRole) => {
    if (!accountRoles.includes(role)) throw new Error(`This account does not have a ${role} workspace.`);
    if (session) await AsyncStorage.setItem(`${ACTIVE_ACCOUNT_ROLE_KEY}${session.user.id}`, role);
    setActiveRoleState(role);
  }, [accountRoles, session]);

  const redeemAthleteInvite = useCallback(async (code: string) => {
    if (!supabase || !session) throw new Error("Sign in before redeeming an athlete invite.");
    await AsyncStorage.setItem(PENDING_ACCOUNT_ROLE_KEY, "athlete");
    const { error: redeemError } = await supabase.rpc("redeem_athlete_invite", { p_code: code.trim().toLowerCase() });
    if (redeemError) throw redeemError;
    await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
    setActiveRoleState("athlete");
    await loadSupabaseData(session.user.id);
  }, [loadSupabaseData, session]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error: authError } = await supabase.auth.signOut();
    if (authError) throw authError;
  }, []);

  const createAthlete = useCallback(async (name: string) => {
    if (supabase && session) {
      const { data, error: insertError } = await supabase
        .from("athletes")
        .insert({ name, coach_id: session.user.id })
        .select("id, coach_id, auth_user_id, name, avatar_url")
        .single();
      if (insertError) throw insertError;
      setAthletes((current) => [...current, data].sort((a, b) => a.name.localeCompare(b.name)));
      return;
    }

    const next = [...athletes, { id: `athlete-${Date.now()}`, name, avatar_url: null }].sort((a, b) => a.name.localeCompare(b.name));
    await persistDemo(next, workouts);
    setAthletes(next);
  }, [athletes, persistDemo, session, workouts]);

  const createAthleteInvite = useCallback(async (athleteId: string) => {
    if (!supabase || !session) throw new Error("Sign in as the coach to create an athlete invite.");
    const { data, error: inviteError } = await supabase.rpc("create_athlete_invite", { p_athlete_id: athleteId });
    if (inviteError) throw inviteError;
    if (typeof data !== "string" || !data) throw new Error("The invite was created but no code was returned.");
    return data;
  }, [session]);

  const updateAvatar = useCallback(async (athleteId: string, uri: string, width: number, height: number) => {
    if (!supabase || !session || !athleteProfile || athleteProfile.id !== athleteId || athleteProfile.auth_user_id !== session.user.id) {
      throw new Error("Only the athlete can update their profile photo.");
    }
    if (!athleteProfile.coach_id) throw new Error("This athlete profile is missing its coach association.");

    const path = `${athleteProfile.coach_id}/${athleteProfile.id}/${Crypto.randomUUID()}.jpg`;
    const previousPath = athleteProfile.avatar_url;
    await uploadCompressedAvatar(path, uri, width, height);

    const { error: updateError } = await supabase
      .from("athletes")
      .update({ avatar_url: path })
      .eq("id", athleteProfile.id)
      .eq("auth_user_id", session.user.id)
      .select("id")
      .single();
    if (updateError) {
      const { error: cleanupError } = await supabase.storage.from("athlete-avatars").remove([path]);
      if (cleanupError) {
        throw new Error(`The photo could not be saved, and its temporary upload could not be removed: ${cleanupError.message}`);
      }
      throw updateError;
    }

    const updated = { ...athleteProfile, avatar_url: path };
    setAthleteProfile(updated);
    setAthletes((current) => current.map((athlete) => athlete.id === updated.id ? updated : athlete));

    if (previousPath && !/^https?:\/\//i.test(previousPath)) {
      const { error: cleanupError } = await supabase.storage.from("athlete-avatars").remove([previousPath]);
      if (cleanupError) throw new Error(`Your new photo is saved, but the previous photo could not be removed: ${cleanupError.message}`);
    }
  }, [athleteProfile, session]);

  const saveWorkout = useCallback(async (athleteId: string, date: string, plannedMiles: number, notes: string) => {
    if (supabase && session) {
      const previous = workouts.find((workout) => workout.athlete_id === athleteId && workout.date === date);
      const optimistic: Workout = {
        id: `pending-workout-${++optimisticWorkoutId.current}`,
        athlete_id: athleteId,
        date,
        planned_miles: plannedMiles,
        notes
      };
      setWorkouts((current) => [
        ...current.filter((workout) => !(workout.athlete_id === athleteId && workout.date === date)),
        optimistic
      ]);

      try {
        const { data, error: upsertError } = await supabase
          .from("workouts")
          .upsert(
            { athlete_id: athleteId, date, planned_miles: plannedMiles, notes },
            { onConflict: "athlete_id,date" }
          )
          .select("id, athlete_id, date, planned_miles, notes")
          .single();
        if (upsertError) throw upsertError;
        const saved = { ...data, planned_miles: Number(data.planned_miles), notes: data.notes ?? "" };
        setWorkouts((current) => {
          if (!current.some((workout) => workout.id === optimistic.id)) return current;
          return [...current.filter((workout) => workout.id !== optimistic.id), saved];
        });
      } catch (caught) {
        setWorkouts((current) => {
          if (!current.some((workout) => workout.id === optimistic.id)) return current;
          return [
            ...current.filter((workout) => workout.id !== optimistic.id),
            ...(previous ? [previous] : [])
          ];
        });
        throw caught;
      }
      return;
    }

    const existing = workouts.find((workout) => workout.athlete_id === athleteId && workout.date === date);
    const saved: Workout = {
      id: existing?.id ?? `workout-${Date.now()}`,
      athlete_id: athleteId,
      date,
      planned_miles: plannedMiles,
      notes
    };
    const next = [...workouts.filter((workout) => !(workout.athlete_id === athleteId && workout.date === date)), saved];
    await persistDemo(athletes, next);
    setWorkouts(next);
  }, [athletes, persistDemo, session, workouts]);

  const value = useMemo(() => ({
    athletes,
    workouts,
    athleteProfile,
    athleteWorkouts,
    accountRoles,
    activeRole,
    session,
    loading,
    error,
    demoMode: !isSupabaseConfigured,
    signIn,
    signUp,
    setActiveRole,
    redeemAthleteInvite,
    signOut,
    createAthlete,
    createAthleteInvite,
    updateAvatar,
    saveWorkout
  }), [athletes, workouts, athleteProfile, athleteWorkouts, accountRoles, activeRole, session, loading, error, signIn, signUp, setActiveRole, redeemAthleteInvite, signOut, createAthlete, createAthleteInvite, updateAvatar, saveWorkout]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppData must be used inside AppProvider.");
  return context;
}
