import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Athlete, LocalData, Workout } from "@/types";
import { addDays, toISODate } from "@/lib/mileage";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const STORAGE_KEY = "@stride-coach/local-data-v1";

interface AppContextValue {
  athletes: Athlete[];
  workouts: Workout[];
  session: Session | null;
  loading: boolean;
  error: string | null;
  demoMode: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createAthlete: (name: string) => Promise<void>;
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
  const workouts: Workout[] = [
    { id: "workout-1", athlete_id: "demo-1", date: today, planned_miles: 5, notes: "Easy conversational miles. Keep the effort relaxed." },
    { id: "workout-2", athlete_id: "demo-1", date: addDays(today, 2), planned_miles: 7, notes: "Steady aerobic run." },
    { id: "workout-3", athlete_id: "demo-1", date: addDays(today, 4), planned_miles: 10, notes: "Long run. Bring water and keep it comfortable." },
    { id: "workout-4", athlete_id: "demo-2", date: addDays(today, 1), planned_miles: 4, notes: "Easy recovery run." },
    { id: "workout-5", athlete_id: "demo-2", date: addDays(today, 3), planned_miles: 6, notes: "Rolling route, relaxed effort." },
    { id: "workout-6", athlete_id: "demo-3", date: addDays(today, -1), planned_miles: 3, notes: "Shakeout." },
    { id: "workout-7", athlete_id: "demo-4", date: addDays(today, 5), planned_miles: 8, notes: "Build gradually through the final miles." }
  ];
  return { athletes, workouts };
}

async function loadDemoData(): Promise<LocalData> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = makeDemoData();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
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
  return parsed as LocalData;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const optimisticWorkoutId = useRef(0);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSupabaseData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const [athleteResult, workoutResult] = await Promise.all([
      supabase.from("athletes").select("id, coach_id, name, avatar_url").order("name"),
      supabase.from("workouts").select("id, athlete_id, date, planned_miles, notes").order("date")
    ]);
    if (athleteResult.error) throw athleteResult.error;
    if (workoutResult.error) throw workoutResult.error;
    setAthletes(athleteResult.data ?? []);
    setWorkouts((workoutResult.data ?? []).map((workout) => ({
      ...workout,
      planned_miles: Number(workout.planned_miles),
      notes: workout.notes ?? ""
    })));
    setLoading(false);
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
          }
          return;
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!active) return;
        setSession(data.session);
        if (data.session) await loadSupabaseData();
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
            void loadSupabaseData().catch((caught: unknown) => {
              setError(caught instanceof Error ? caught.message : "Unable to load your coaching data.");
              setLoading(false);
            });
          }, 0);
        } else {
          setAthletes([]);
          setWorkouts([]);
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

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) throw authError;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error: authError } = await supabase.auth.signUp({ email, password });
    if (authError) throw authError;
  }, []);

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
        .select("id, coach_id, name, avatar_url")
        .single();
      if (insertError) throw insertError;
      setAthletes((current) => [...current, data].sort((a, b) => a.name.localeCompare(b.name)));
      return;
    }

    const next = [...athletes, { id: `athlete-${Date.now()}`, name, avatar_url: null }].sort((a, b) => a.name.localeCompare(b.name));
    await persistDemo(next, workouts);
    setAthletes(next);
  }, [athletes, persistDemo, session, workouts]);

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
    session,
    loading,
    error,
    demoMode: !isSupabaseConfigured,
    signIn,
    signUp,
    signOut,
    createAthlete,
    saveWorkout
  }), [athletes, workouts, session, loading, error, signIn, signUp, signOut, createAthlete, saveWorkout]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppData must be used inside AppProvider.");
  return context;
}
