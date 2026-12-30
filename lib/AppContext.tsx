import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import type { Session } from "@supabase/supabase-js";
import { AppState } from "react-native";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AccountRole, Athlete, CoachSettings, LocalData, LockedWorkout, RoutePoint, RunDetails, RunPlace, RunType, Workout, WorkoutActivityType, WorkoutReleaseMode } from "@/types";
import { addDays, getMonday, toISODate } from "@/lib/mileage";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { uploadCompressedAvatar } from "@/lib/avatarStorage";
import { getErrorMessage } from "@/lib/errors";
import { turnOffNotifications } from "@/lib/notifications";
import { DEMO_ROUTES } from "@/lib/demoRoute";
import { DEFAULT_SETTINGS, splitReleased } from "@/lib/release";
import { NO_DETAILS } from "@/lib/runFacts";
import { NEW_WORKOUT_FIELDS } from "@/lib/workout";

const STORAGE_KEY = "@stride-coach/local-data-v1";
const DEMO_SEED_VERSION_KEY = "@stride-coach/demo-seed-version";
const DEMO_SEED_VERSION = "weeks-v3";
/** Changes every day, so there are always fresh runs to answer. */
const getDemoSeed = () => `${DEMO_SEED_VERSION}:${toISODate(new Date())}`;
const PENDING_ATHLETE_INVITE_KEY = "@stride-coach/pending-athlete-invite";
const PENDING_ACCOUNT_ROLE_KEY = "@stride-coach/pending-account-role";
const ACTIVE_ACCOUNT_ROLE_KEY = "@stride-coach/active-account-role:";
/** Where demo mode keeps the coach's settings, reports and excused weeks. */
export const DEMO_TEAM_KEY = "@stride-coach/demo-team-v1";
/** Who the demo's athlete view belongs to. The demo coach coaches them too. */
const DEMO_ATHLETE_ID = "demo-1";

/** The choices a coach makes about a workout beyond what it is. */
export type WorkoutOptions = Pick<Workout, "release_mode" | "release_time" | "run_type">;

interface AppContextValue {
  athletes: Athlete[];
  workouts: Workout[];
  athleteProfile: Athlete | null;
  athleteWorkouts: Workout[];
  /** The signed-in athlete's workouts that their coach hasn't opened yet. */
  lockedWorkouts: LockedWorkout[];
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
  refresh?: () => Promise<void>;
  createAthlete: (name: string) => Promise<void>;
  createAthleteInvite: (athleteId: string) => Promise<string>;
  updateAvatar: (athleteId: string, uri: string, width: number, height: number) => Promise<void>;
  saveWorkout: (athleteId: string, date: string, activityType: WorkoutActivityType, plannedMiles: number | null, notes: string, options: WorkoutOptions) => Promise<void>;
  removeWorkout: (athleteId: string, date: string) => Promise<void>;
  updateWorkoutCompletion: (workoutId: string, completed: boolean, actualMiles: number | null, details?: RunDetails) => Promise<void>;
  saveRunFeedback: (workoutId: string, effort: number | null, note: string) => Promise<void>;
  replyToRun: (workoutId: string, reply: string) => Promise<void>;
  /** Opens workouts for their athletes now, whatever the coach's setting. */
  releaseWorkouts: (workoutIds: string[]) => Promise<void>;
  replaceWeekWorkouts: (athleteId: string, weekStart: string, plannedWorkouts: Workout[]) => Promise<void>;
  replaceScheduleRange: (athleteId: string, rangeStart: string, rangeEnd: string, plannedWorkouts: Workout[]) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeWorkout(workout: {
  id: string;
  athlete_id: string;
  date: string;
  activity_type?: string | null;
  planned_miles?: number | string | null;
  notes?: string | null;
  actual_miles?: number | string | null;
  completed_at?: string | null;
  effort?: number | null;
  athlete_note?: string | null;
  duration_seconds?: number | null;
  heart_rate?: number | null;
  place?: string | null;
  route?: RoutePoint[] | null;
  coach_reply?: string | null;
  coach_replied_at?: string | null;
  release_mode?: string | null;
  release_time?: string | null;
  run_type?: string | null;
}): Workout {
  const legacyMiles = workout.planned_miles == null ? null : Number(workout.planned_miles);
  const activityType = workout.activity_type ?? (legacyMiles === null || legacyMiles === 0 ? "rest" : "run");
  if (activityType !== "run" && activityType !== "rest" && activityType !== "cross_training") {
    throw new Error(`Workout ${workout.id} has an unsupported activity type.`);
  }
  const normalizedType = activityType === "run" && legacyMiles === 0 ? "rest" : activityType;
  return {
    id: workout.id,
    athlete_id: workout.athlete_id,
    date: workout.date,
    activity_type: normalizedType,
    planned_miles: normalizedType === "run" ? legacyMiles : null,
    notes: workout.notes ?? "",
    actual_miles: workout.actual_miles == null ? null : Number(workout.actual_miles),
    completed_at: workout.completed_at ?? null,
    effort: workout.effort ?? null,
    athlete_note: workout.athlete_note ?? "",
    duration_seconds: workout.duration_seconds ?? null,
    heart_rate: workout.heart_rate ?? null,
    place: (workout.place ?? null) as RunPlace | null,
    route: workout.route ?? null,
    coach_reply: workout.coach_reply ?? "",
    coach_replied_at: workout.coach_replied_at ?? null,
    release_mode: (workout.release_mode ?? null) as WorkoutReleaseMode | null,
    release_time: workout.release_time?.slice(0, 5) ?? null,
    run_type: (workout.run_type ?? null) as RunType | null
  };
}

function toInviteError(error: { code: string }) {
  return error.code === "23505" ? new Error("This login is already connected to another athlete profile.") : error;
}

// Every column, so the app keeps working on a database that predates the newest ones.
const WORKOUT_COLUMNS = "*";
const PAGE_SIZE = 1000;

/** Supabase caps how many rows one request returns, so keep asking until every workout is loaded. */
async function fetchAllWorkouts(athleteIds: string[]): Promise<Workout[]> {
  if (!supabase || athleteIds.length === 0) return [];
  const byId = new Map<string, Workout>();
  let received = 0;
  let total = Infinity;
  while (received < total) {
    const { data, count, error } = await supabase
      .from("workouts")
      .select(WORKOUT_COLUMNS, { count: "exact" })
      .in("athlete_id", athleteIds)
      .order("date")
      .order("id")
      .range(received, received + PAGE_SIZE - 1);
    // Rows were deleted while loading, so there is no next page.
    if (error?.code === "PGRST103") break;
    if (error) throw error;
    if (data.length === 0) break;
    data.forEach((row) => byId.set(row.id, normalizeWorkout(row)));
    received += data.length;
    total = count ?? Infinity;
  }
  return [...byId.values()];
}

async function fetchLockedWorkouts(): Promise<LockedWorkout[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_locked_workouts");
  // Databases that predate plan release have nothing to hide.
  if (error?.code === "PGRST202") return [];
  if (error) throw error;
  return data as LockedWorkout[];
}

function makeDemoData(): LocalData {
  const today = toISODate(new Date());
  const athletes: Athlete[] = [
    { id: "demo-1", name: "Jordan Lee", avatar_url: null },
    { id: "demo-2", name: "Maya Chen", avatar_url: null },
    { id: "demo-3", name: "Elliot Brooks", avatar_url: null },
    { id: "demo-4", name: "Sam Rivera", avatar_url: null }
  ];
  return { athletes, workouts: makeDemoWorkouts(athletes, today) };
}

function makeDemoWorkouts(athletes: Athlete[], referenceDate: string): Workout[] {
  // Always the last six weeks and the rest of this one, so the demo looks alive on any day.
  const start = addDays(getMonday(referenceDate), -42);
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
      ? ["Easy conversational run.", "Steady aerobic run.", "Long run · build gradually and keep the effort relaxed."]
      : ["Easy conversational run.", "Steady aerobic run.", "Recovery pace; keep it comfortable.", "Long run · build gradually and keep the effort relaxed."];
    for (let day = 0; day < 49; day += 1) {
      const workoutIndex = schedule.weekdays.indexOf(day % 7);
      if (workoutIndex === -1) continue;

      const isoDate = addDays(start, day);
      // Leave the second athlete's recent runs unlogged so the demo shows both states.
      const completed = isoDate < referenceDate && !(athleteIndex === 1 && isoDate >= addDays(referenceDate, -7));
      workouts.push({
        ...NEW_WORKOUT_FIELDS,
        id: `demo-${athlete.id}-${isoDate}`,
        athlete_id: athlete.id,
        date: isoDate,
        activity_type: "run",
        planned_miles: schedule.miles[workoutIndex],
        notes: notes[workoutIndex],
        actual_miles: completed ? schedule.miles[workoutIndex] : null,
        completed_at: completed ? `${isoDate}T15:00:00.000Z` : null
      });
    }
  });

  // How each athlete's latest runs went, newest first, so the demo coach has something to answer.
  const easy: Partial<Workout> = { run_type: "easy", notes: "Easy conversational run.", planned_miles: 4, place: "outside" };
  const feedback: Partial<Workout>[][] = [
    [
      { run_type: "long", planned_miles: 9, actual_miles: 8.9, effort: 4, athlete_note: "Felt strong, so I let it go a little.", duration_seconds: 3270, heart_rate: 177, place: "outside", route: DEMO_ROUTES.whole },
      { ...easy, actual_miles: 4.1, effort: 2, athlete_note: "Kept it slow like you said. Felt great.", duration_seconds: 2337, heart_rate: 138, route: DEMO_ROUTES.north }
    ],
    [],
    [
      { ...easy, actual_miles: 4, effort: 4, athlete_note: "Calf was tight the whole way.", duration_seconds: 2260, heart_rate: 152, route: DEMO_ROUTES.south },
      { ...easy, actual_miles: 4.1, effort: 2, athlete_note: "New loop today. Loved the hills.", duration_seconds: 2255, heart_rate: 141, route: DEMO_ROUTES.north }
    ],
    [{ effort: 3, athlete_note: "" }]
  ];
  athletes.forEach((athlete, index) => {
    const finished = workouts.filter((workout) => workout.athlete_id === athlete.id && workout.completed_at).reverse();
    feedback[index]?.forEach((details, position) => {
      if (finished[position]) Object.assign(finished[position], details);
    });
  });
  return workouts;
}

async function loadDemoSettings(): Promise<CoachSettings> {
  const raw = await AsyncStorage.getItem(DEMO_TEAM_KEY);
  return { ...DEFAULT_SETTINGS, ...(raw ? (JSON.parse(raw) as { settings?: Partial<CoachSettings> }).settings : null) };
}

async function loadDemoData(): Promise<LocalData> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = makeDemoData();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    await AsyncStorage.setItem(DEMO_SEED_VERSION_KEY, getDemoSeed());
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
  data.workouts = data.workouts.map((workout) => normalizeWorkout(workout));
  const seedVersion = await AsyncStorage.getItem(DEMO_SEED_VERSION_KEY);
  if (seedVersion === getDemoSeed()) return data;

  // A new day, or new samples: replace the sample runs and keep what was added by hand.
  const own = data.workouts.filter((workout) => !workout.id.startsWith("demo-"));
  const ownDates = new Set(own.map((workout) => `${workout.athlete_id}:${workout.date}`));
  const samples = makeDemoWorkouts(data.athletes.filter((athlete) => athlete.id.startsWith("demo-")), toISODate(new Date()))
    .filter((workout) => !ownDates.has(`${workout.athlete_id}:${workout.date}`));
  const updatedData = { ...data, workouts: [...own, ...samples] };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData));
  await AsyncStorage.setItem(DEMO_SEED_VERSION_KEY, getDemoSeed());
  return updatedData;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const latestWorkouts = useRef(workouts);
  useEffect(() => {
    latestWorkouts.current = workouts;
  }, [workouts]);
  const [ownProfile, setAthleteProfile] = useState<Athlete | null>(null);
  const [loadedWorkouts, setAthleteWorkouts] = useState<Workout[]>([]);
  const [loadedLocked, setLockedWorkouts] = useState<LockedWorkout[]>([]);
  const [demoSettings, setDemoSettings] = useState<CoachSettings>(DEFAULT_SETTINGS);
  // In demo mode the athlete's side is one of the coach's own athletes, so each side sees what the other did.
  const demoAthlete = isSupabaseConfigured ? undefined : athletes.find((athlete) => athlete.id === DEMO_ATHLETE_ID);
  const demoView = useMemo(
    () => demoAthlete ? splitReleased(workouts.filter((workout) => workout.athlete_id === demoAthlete.id), demoSettings, new Date()) : null,
    [demoAthlete, demoSettings, workouts]
  );
  const athleteProfile = demoAthlete ?? ownProfile;
  const athleteWorkouts = demoView?.visible ?? loadedWorkouts;
  const lockedWorkouts = demoView?.locked ?? loadedLocked;
  const [accountRoles, setAccountRoles] = useState<AccountRole[]>(["coach"]);
  const [activeRole, setActiveRoleState] = useState<AccountRole>("coach");
  const optimisticWorkoutId = useRef(0);
  const loadedUserId = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSupabaseData = useCallback(async (userId: string, showLoading = true) => {
    if (!supabase) return;
    if (showLoading) setLoading(true);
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
          // These can never succeed on a retry, so stop trying the saved code.
          if (redeemError.code === "P0001" || redeemError.code === "23505") await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
          throw toInviteError(redeemError);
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

      const [coachWorkouts, ownWorkouts, ownLocked] = await Promise.all([
        fetchAllWorkouts((coachAthletesResult.data ?? []).map((athlete) => athlete.id)),
        fetchAllWorkouts(profile ? [profile.id] : []),
        profile ? fetchLockedWorkouts() : []
      ]);

      const roleList = [...roles];
      setAccountRoles(roleList);
      setAthleteProfile(profile);
      setAthletes(coachAthletesResult.data ?? []);
      setWorkouts(coachWorkouts);
      setAthleteWorkouts(ownWorkouts);
      setLockedWorkouts(ownLocked);
      await AsyncStorage.setItem(`${ACTIVE_ACCOUNT_ROLE_KEY}${userId}`, requestedRole);
      await AsyncStorage.removeItem(PENDING_ACCOUNT_ROLE_KEY);
      loadedUserId.current = userId;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        if (!isSupabaseConfigured || !supabase) {
          const [data, settings, savedRole] = await Promise.all([loadDemoData(), loadDemoSettings(), AsyncStorage.getItem(`${ACTIVE_ACCOUNT_ROLE_KEY}demo`)]);
          if (active) {
            setAthletes(data.athletes);
            setWorkouts(data.workouts);
            setDemoSettings(settings);
            setAccountRoles(["coach", "athlete"]);
            setActiveRoleState(savedRole === "athlete" ? "athlete" : "coach");
          }
          return;
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!active) return;
        setSession(data.session);
        if (data.session) await loadSupabaseData(data.session.user.id);
      } catch (caught) {
        if (active) setError(getErrorMessage(caught, "Unable to load your coaching data."));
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
          // Token refreshes and returning to a browser tab also land here. Only a
          // new sign-in shows the spinner, which would otherwise reset navigation.
          const isNewSignIn = loadedUserId.current !== nextSession.user.id;
          if (isNewSignIn) setLoading(true);
          setTimeout(() => {
            void loadSupabaseData(nextSession.user.id, isNewSignIn).catch((caught: unknown) => {
              setError(getErrorMessage(caught, "Unable to load your coaching data."));
              setLoading(false);
            });
          }, 0);
        } else {
          loadedUserId.current = null;
          setAthletes([]);
          setWorkouts([]);
          setAthleteWorkouts([]);
          setLockedWorkouts([]);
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

  const changeDemoWorkout = useCallback(async (workoutId: string, change: Partial<Workout>) => {
    // Two quick changes must build on each other, not both on what was last drawn.
    const next = latestWorkouts.current.map((item) => item.id === workoutId ? { ...item, ...change } : item);
    latestWorkouts.current = next;
    setWorkouts(next);
    await persistDemo(athletes, next);
  }, [athletes, persistDemo]);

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
    // The coach may have changed when workouts open since the demo started.
    if (!isSupabaseConfigured) setDemoSettings(await loadDemoSettings());
    await AsyncStorage.setItem(`${ACTIVE_ACCOUNT_ROLE_KEY}${session?.user.id ?? "demo"}`, role);
    setActiveRoleState(role);
  }, [accountRoles, session]);

  const redeemAthleteInvite = useCallback(async (code: string) => {
    if (!supabase || !session) throw new Error("Sign in before redeeming an athlete invite.");
    await AsyncStorage.setItem(PENDING_ACCOUNT_ROLE_KEY, "athlete");
    const { error: redeemError } = await supabase.rpc("redeem_athlete_invite", { p_code: code.trim().toLowerCase() });
    if (redeemError) throw toInviteError(redeemError);
    await AsyncStorage.removeItem(PENDING_ATHLETE_INVITE_KEY);
    setActiveRoleState("athlete");
    await loadSupabaseData(session.user.id);
  }, [loadSupabaseData, session]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    // Needs the session, so it has to come first. Being offline shouldn't block signing out.
    await turnOffNotifications().catch((caught: unknown) => console.warn("Unable to unlink notifications.", caught));
    const { error: authError } = await supabase.auth.signOut();
    if (authError) throw authError;
  }, []);

  // Reloads without the full-screen spinner, so the current screen keeps its state.
  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      await loadSupabaseData(session.user.id, false);
    } catch {
      setError("Couldn’t refresh. Check your connection and try again.");
    }
  }, [loadSupabaseData, session]);

  // Workouts can open, and coaches can reply, while an athlete's app is in the background.
  useEffect(() => {
    if (activeRole !== "athlete" || !session) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [activeRole, refresh, session]);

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

  const saveWorkout = useCallback(async (
    athleteId: string,
    date: string,
    activityType: WorkoutActivityType,
    plannedMiles: number | null,
    notes: string,
    options: WorkoutOptions
  ) => {
    if (activityType === "run" && (plannedMiles === null || !Number.isFinite(plannedMiles) || plannedMiles <= 0)) {
      throw new Error("Run plans need a mileage greater than zero.");
    }
    if (activityType !== "run" && plannedMiles !== null) {
      throw new Error("Rest and cross-training plans cannot have running mileage.");
    }
    const previous = workouts.find((workout) => workout.athlete_id === athleteId && workout.date === date);
    if (previous?.completed_at && previous.activity_type === "run" && activityType !== "run") {
      throw new Error("A completed run cannot be changed to another activity. Remove its plan to keep the run log.");
    }

    const plan = { athlete_id: athleteId, date, activity_type: activityType, planned_miles: plannedMiles, notes };
    // Only what changed, so plain plans still save on a database that predates these columns.
    const changedOptions = Object.fromEntries(
      (Object.keys(options) as (keyof WorkoutOptions)[]).filter((key) => options[key] !== (previous?.[key] ?? null)).map((key) => [key, options[key]])
    );

    if (supabase && session) {
      const optimistic: Workout = { ...NEW_WORKOUT_FIELDS, ...previous, ...plan, ...options, id: `pending-workout-${++optimisticWorkoutId.current}` };
      setWorkouts((current) => [
        ...current.filter((workout) => !(workout.athlete_id === athleteId && workout.date === date)),
        optimistic
      ]);

      try {
        const { data, error: upsertError } = await supabase
          .from("workouts")
          .upsert(
            { ...plan, ...changedOptions },
            { onConflict: "athlete_id,date" }
          )
          .select(WORKOUT_COLUMNS)
          .single();
        if (upsertError) throw upsertError;
        const saved = normalizeWorkout(data);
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

    const saved: Workout = { ...NEW_WORKOUT_FIELDS, ...previous, ...plan, ...options, id: previous?.id ?? `workout-${Date.now()}` };
    const next = [...workouts.filter((workout) => !(workout.athlete_id === athleteId && workout.date === date)), saved];
    await persistDemo(athletes, next);
    setWorkouts(next);
  }, [athletes, persistDemo, session, workouts]);

  const removeWorkout = useCallback(async (athleteId: string, date: string) => {
    const isTarget = (workout: Workout) => workout.athlete_id === athleteId && workout.date === date;

    if (supabase && session) {
      // Let the database decide whether the run was logged: the athlete may have
      // finished it after this screen loaded, and that log must survive.
      const { data: deleted, error: deleteError } = await supabase
        .from("workouts")
        .delete()
        .eq("athlete_id", athleteId)
        .eq("date", date)
        .is("completed_at", null)
        .select("id");
      if (deleteError) throw deleteError;

      let retained: Workout | null = null;
      if (deleted.length === 0) {
        const { data, error: updateError } = await supabase
          .from("workouts")
          .update({ planned_miles: null, notes: "" })
          .eq("athlete_id", athleteId)
          .eq("date", date)
          .not("completed_at", "is", null)
          .select(WORKOUT_COLUMNS)
          .maybeSingle();
        if (updateError) throw updateError;
        retained = data ? normalizeWorkout(data) : null;
      }
      setWorkouts((current) => [...current.filter((workout) => !isTarget(workout)), ...(retained ? [retained] : [])]);
      return;
    }

    const next = workouts.flatMap((workout) => {
      if (!isTarget(workout)) return [workout];
      return workout.completed_at ? [{ ...workout, planned_miles: null, notes: "" }] : [];
    });
    await persistDemo(athletes, next);
    setWorkouts(next);
  }, [athletes, persistDemo, session, workouts]);

  const updateWorkoutCompletion = useCallback(async (workoutId: string, completed: boolean, actualMiles: number | null, details?: RunDetails) => {
    const workout = athleteWorkouts.find((item) => item.id === workoutId);
    if (!athleteProfile || activeRole !== "athlete" || !workout || workout.athlete_id !== athleteProfile.id) {
      throw new Error("Only the athlete assigned to this run can update its completion.");
    }
    if (workout.activity_type !== "run") throw new Error("Only runs can be marked complete.");
    if (actualMiles !== null && (!completed || !Number.isFinite(actualMiles) || actualMiles < 0)) {
      throw new Error("Actual mileage must be zero or more and can only be saved for a completed run.");
    }
    // Undoing a run clears what was known about it. Otherwise only what changed is sent, so
    // finishing a run still works on a database that predates these columns.
    const next = completed ? details : NO_DETAILS;
    const changedDetails = next
      ? Object.fromEntries((Object.keys(NO_DETAILS) as (keyof RunDetails)[]).filter((key) => next[key] !== workout[key]).map((key) => [key, next[key]]))
      : {};
    const change = {
      ...changedDetails,
      completed_at: completed ? workout.completed_at ?? new Date().toISOString() : null,
      actual_miles: completed ? actualMiles : null,
      // Feedback belongs to a finished run, so undoing the run clears it.
      ...(!completed && (workout.effort !== null || workout.athlete_note) ? { effort: null, athlete_note: "" } : {})
    };
    if (!isSupabaseConfigured) {
      await changeDemoWorkout(workoutId, change);
      return;
    }
    if (!supabase || !session) throw new Error("Run logging requires a connected athlete account.");
    const { data, error: updateError } = await supabase
      .from("workouts")
      .update(change)
      .eq("id", workoutId)
      .select(WORKOUT_COLUMNS)
      .single();
    if (updateError) throw updateError;
    const saved = normalizeWorkout(data);
    setAthleteWorkouts((current) => current.map((item) => item.id === workoutId ? saved : item));
    setWorkouts((current) => current.map((item) => item.id === workoutId ? saved : item));
  }, [activeRole, athleteProfile, athleteWorkouts, changeDemoWorkout, session]);

  const saveRunFeedback = useCallback(async (workoutId: string, effort: number | null, note: string) => {
    if (!isSupabaseConfigured && activeRole === "athlete") {
      await changeDemoWorkout(workoutId, { effort, athlete_note: note });
      return;
    }
    if (!supabase || !session || activeRole !== "athlete") throw new Error("Only the athlete can add how their run felt.");
    const { data, error: updateError } = await supabase
      .from("workouts")
      .update({ effort, athlete_note: note })
      .eq("id", workoutId)
      .select(WORKOUT_COLUMNS)
      .single();
    if (updateError) throw updateError;
    const saved = normalizeWorkout(data);
    setAthleteWorkouts((current) => current.map((item) => item.id === workoutId ? saved : item));
    setWorkouts((current) => current.map((item) => item.id === workoutId ? saved : item));
  }, [activeRole, changeDemoWorkout, session]);

  const replyToRun = useCallback(async (workoutId: string, reply: string) => {
    if (supabase && session) {
      const { data, error: updateError } = await supabase
        .from("workouts")
        .update({ coach_reply: reply })
        .eq("id", workoutId)
        .select(WORKOUT_COLUMNS)
        .single();
      if (updateError) throw updateError;
      const saved = normalizeWorkout(data);
      setWorkouts((current) => current.map((item) => item.id === workoutId ? saved : item));
      return;
    }
    await changeDemoWorkout(workoutId, { coach_reply: reply, coach_replied_at: reply ? new Date().toISOString() : null });
  }, [changeDemoWorkout, session]);

  const releaseWorkouts = useCallback(async (workoutIds: string[]) => {
    const released = { release_mode: "immediate" as const, release_time: null };
    const ids = new Set(workoutIds);
    if (supabase && session) {
      // Ids travel in the address of the request, which has a length limit.
      for (let start = 0; start < workoutIds.length; start += 100) {
        const { error: updateError } = await supabase.from("workouts").update(released).in("id", workoutIds.slice(start, start + 100));
        if (updateError) throw updateError;
      }
      setWorkouts((current) => current.map((item) => ids.has(item.id) ? { ...item, ...released } : item));
      return;
    }
    const next = workouts.map((item) => ids.has(item.id) ? { ...item, ...released } : item);
    await persistDemo(athletes, next);
    setWorkouts(next);
  }, [athletes, persistDemo, session, workouts]);

  const replaceScheduleRange = useCallback(async (athleteId: string, rangeStart: string, rangeEnd: string, plannedWorkouts: Workout[]) => {
    if (rangeStart > rangeEnd || plannedWorkouts.some((workout) => workout.date < rangeStart || workout.date > rangeEnd)) {
      throw new Error("The generated schedule contains dates outside the selected range.");
    }
    if (plannedWorkouts.some((workout) =>
      workout.athlete_id !== athleteId ||
      (workout.activity_type === "run" && (workout.planned_miles === null || workout.planned_miles <= 0)) ||
      (workout.activity_type !== "run" && workout.planned_miles !== null)
    )) {
      throw new Error("The generated schedule contains an invalid workout.");
    }
    const completedRunDates = new Set(workouts
      .filter((workout) => workout.athlete_id === athleteId && workout.completed_at !== null && workout.activity_type === "run")
      .map((workout) => workout.date));
    const applicableWorkouts = plannedWorkouts.filter((workout) =>
      !completedRunDates.has(workout.date) || workout.activity_type === "run"
    );
    const plannedDates = new Set(applicableWorkouts.map((workout) => workout.date));
    const completedToRetain = workouts.filter((workout) =>
      workout.athlete_id === athleteId &&
      workout.date >= rangeStart &&
      workout.date <= rangeEnd &&
      workout.completed_at !== null &&
      !plannedDates.has(workout.date)
    );
    // A type picked for the old plan would mislabel the new one.
    const clearsTypes = workouts.some((workout) => workout.athlete_id === athleteId && workout.run_type !== null && plannedDates.has(workout.date));
    if (supabase && session) {
      let savedWorkouts: Workout[] = [];
      if (applicableWorkouts.length > 0) {
        const { data, error: upsertError } = await supabase
          .from("workouts")
          .upsert(
            applicableWorkouts.map(({ date, activity_type, planned_miles, notes }) => ({
              athlete_id: athleteId,
              date,
              activity_type,
              planned_miles,
              notes,
              ...(clearsTypes ? { run_type: null } : {})
            })),
            { onConflict: "athlete_id,date" }
          )
          .select(WORKOUT_COLUMNS);
        if (upsertError) throw upsertError;
        savedWorkouts = (data ?? []).map((workout) => normalizeWorkout(workout));
      }

      if (completedToRetain.length > 0) {
        const { error: retainError } = await supabase
          .from("workouts")
          .update({ planned_miles: null, notes: "" })
          .in("id", completedToRetain.map((workout) => workout.id));
        if (retainError) throw new Error(`The schedule could not preserve completed runs: ${retainError.message}`);
      }

      let deleteBuilder = supabase
        .from("workouts")
        .delete()
        .eq("athlete_id", athleteId)
        .gte("date", rangeStart)
        .lte("date", rangeEnd)
        .is("completed_at", null);
      if (applicableWorkouts.length > 0) {
        deleteBuilder = deleteBuilder.not("date", "in", `(${applicableWorkouts.map((workout) => `"${workout.date}"`).join(",")})`);
      }
      const { error: deleteError } = await deleteBuilder;
      if (deleteError) throw new Error(`The schedule could not clear previous workouts in the selected range: ${deleteError.message}`);

      const retained = completedToRetain.map((workout) => ({ ...workout, planned_miles: null, notes: "" }));
      setWorkouts((current) => [
        ...current.filter((workout) =>
          workout.athlete_id !== athleteId ||
          workout.date < rangeStart ||
          workout.date > rangeEnd
        ),
        ...retained,
        ...savedWorkouts
      ]);
      return;
    }

    const next = [
      ...workouts.filter((workout) =>
        workout.athlete_id !== athleteId ||
        workout.date < rangeStart ||
        workout.date > rangeEnd
      ),
      ...completedToRetain.map((workout) => ({ ...workout, planned_miles: null, notes: "" })),
      ...applicableWorkouts
    ];
    await persistDemo(athletes, next);
    setWorkouts(next);
  }, [athletes, persistDemo, session, workouts]);

  const replaceWeekWorkouts = useCallback(async (athleteId: string, weekStart: string, plannedWorkouts: Workout[]) => {
    await replaceScheduleRange(athleteId, weekStart, addDays(weekStart, 6), plannedWorkouts);
  }, [replaceScheduleRange]);

  const value = useMemo(() => ({
    athletes,
    workouts,
    athleteProfile,
    athleteWorkouts,
    lockedWorkouts,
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
    refresh: session ? refresh : undefined,
    createAthlete,
    createAthleteInvite,
    updateAvatar,
    saveWorkout,
    removeWorkout,
    updateWorkoutCompletion,
    saveRunFeedback,
    replyToRun,
    releaseWorkouts,
    replaceWeekWorkouts,
    replaceScheduleRange
  }), [athletes, workouts, athleteProfile, athleteWorkouts, lockedWorkouts, accountRoles, activeRole, session, loading, error, signIn, signUp, setActiveRole, redeemAthleteInvite, signOut, refresh, createAthlete, createAthleteInvite, updateAvatar, saveWorkout, removeWorkout, updateWorkoutCompletion, saveRunFeedback, replyToRun, releaseWorkouts, replaceWeekWorkouts, replaceScheduleRange]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppData must be used inside AppProvider.");
  return context;
}
