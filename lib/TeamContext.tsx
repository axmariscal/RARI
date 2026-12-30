import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEMO_TEAM_KEY, useAppData } from "@/lib/AppContext";
import { DEFAULT_SETTINGS, getDeviceTimeZone } from "@/lib/release";
import { supabase } from "@/lib/supabase";
import type { AthleteReport, CoachSettings, GoalRace, ReportKind, WeekPass } from "@/types";

const NOT_SET_UP = "This needs a database update. Run the latest supabase/schema.sql in Supabase, then refresh.";

interface TeamData {
  settings: CoachSettings;
  /** Open reports only. */
  reports: AthleteReport[];
  passes: WeekPass[];
  races: GoalRace[];
}

interface TeamContextValue extends TeamData {
  error: string | null;
  refresh: () => Promise<void>;
  saveSettings: (settings: CoachSettings) => Promise<void>;
  sendReport: (kind: ReportKind, note: string) => Promise<void>;
  acknowledgeReport: (id: string) => Promise<void>;
  /** Answers a report, which also marks it as seen. An empty reply takes both back. */
  replyToReport: (id: string, reply: string) => Promise<void>;
  resolveReport: (id: string) => Promise<void>;
  setWeekExcused: (athleteId: string, weekStart: string, excused: boolean) => Promise<void>;
  saveRace: (race: { name: string; race_date: string } | null) => Promise<void>;
}

const TeamContext = createContext<TeamContextValue | null>(null);

function isMissing(error: { code: string }): boolean {
  // The last two mean a column is missing rather than a whole table.
  return ["PGRST205", "42P01", "PGRST204", "42703"].includes(error.code);
}

function toSaveError(error: { code: string }) {
  return isMissing(error) ? new Error(NOT_SET_UP) : error;
}

function makeEmpty(): TeamData {
  return { settings: { ...DEFAULT_SETTINGS, time_zone: getDeviceTimeZone() }, reports: [], passes: [], races: [] };
}

function makeDemo(): TeamData {
  return {
    ...makeEmpty(),
    reports: [{ id: "demo-report", athlete_id: "demo-4", kind: "injury", note: "Left calf is tight after Tuesday", created_at: new Date().toISOString(), acknowledged_at: null, resolved_at: null, coach_reply: "" }]
  };
}

/** Coach settings, health reports, excused weeks and goal races for the current workspace. */
export function TeamProvider({ children }: { children: React.ReactNode }) {
  const { activeRole, athleteProfile, demoMode, loading: appLoading, session } = useAppData();
  const [data, setData] = useState<TeamData>(makeEmpty);
  // Two changes in a row, such as excusing a week and closing a report, must build on each other.
  const latest = useRef(data);
  latest.current = data;
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const latestRequest = useRef(0);

  const userId = session?.user.id ?? null;
  const isCoach = activeRole === "coach";
  const athleteId = isCoach ? null : athleteProfile?.id ?? null;

  const load = useCallback(async () => {
    // Switching workspace mid-request must not show the other workspace's data.
    const request = ++latestRequest.current;
    const isLatest = () => request === latestRequest.current;
    try {
      if (demoMode) {
        const raw = await AsyncStorage.getItem(DEMO_TEAM_KEY);
        if (isLatest()) setData(raw ? JSON.parse(raw) as TeamData : makeDemo());
        if (isLatest()) setLoaded(true);
        return;
      }
      if (!supabase || !userId || (!isCoach && !athleteId)) return;
      // Someone who coaches and is coached can read both sides, so name the side being shown.
      const scoped = (table: string, columns: string) => {
        const query = supabase!.from(table).select(`${columns}, athletes!inner(id)`);
        return isCoach ? query.eq("athletes.coach_id", userId) : query.eq("athlete_id", athleteId!);
      };
      const [settings, reports, passes, races] = await Promise.all([
        isCoach ? supabase.from("coach_settings").select("*").eq("coach_id", userId).maybeSingle() : { data: null, error: null },
        // Every column, so this keeps working on a database that predates the newest ones.
        scoped("athlete_reports", "*").is("resolved_at", null),
        scoped("week_passes", "athlete_id, week_start"),
        scoped("goal_races", "athlete_id, name, race_date")
      ]);
      const failed = settings.error ?? reports.error ?? passes.error ?? races.error;
      if (!isLatest()) return;
      if (failed) {
        // The rest of the app keeps working on a database that predates these tables.
        setError(isMissing(failed) ? (isCoach ? NOT_SET_UP : null) : "Couldn’t load everything. Check your connection and refresh.");
        return;
      }

      const empty = makeEmpty();
      const saved = settings.data as (CoachSettings & { coach_id: string }) | null;
      setData({
        settings: saved
          ? { ...saved, release_time: saved.release_time.slice(0, 5), summary_time: saved.summary_time.slice(0, 5), quick_replies: saved.quick_replies ?? null }
          : empty.settings,
        reports: reports.data as unknown as AthleteReport[],
        passes: passes.data as unknown as WeekPass[],
        races: races.data as unknown as GoalRace[]
      });
      setError(null);
      setLoaded(true);
    } catch {
      if (isLatest()) setError("Couldn’t load everything. Check your connection and refresh.");
    }
  }, [athleteId, demoMode, isCoach, userId]);

  useEffect(() => {
    if (appLoading) return;
    latestRequest.current += 1;
    setData(makeEmpty());
    setError(null);
    setLoaded(false);
    void load();
  }, [appLoading, load]);

  const update = useCallback(async (next: TeamData) => {
    latest.current = next;
    if (demoMode) await AsyncStorage.setItem(DEMO_TEAM_KEY, JSON.stringify(next));
    setData(next);
  }, [demoMode]);

  const saveSettings = useCallback(async (settings: CoachSettings) => {
    // Until they load, the screen shows defaults, and saving those would replace the real settings.
    if (!loaded) throw new Error(error ?? "Your settings are still loading. Try again in a moment.");
    if (supabase && userId) {
      const { quick_replies, ...rest } = settings;
      const repliesChanged = quick_replies !== latest.current.settings.quick_replies;
      const { error: saveError } = await supabase.from("coach_settings").upsert({ ...rest, ...(repliesChanged ? { quick_replies } : {}), coach_id: userId });
      if (saveError) throw toSaveError(saveError);
    }
    await update({ ...latest.current, settings });
  }, [error, loaded, update, userId]);

  const sendReport = useCallback(async (kind: ReportKind, note: string) => {
    if (demoMode && athleteId) {
      const report: AthleteReport = { id: `report-${Date.now()}`, athlete_id: athleteId, kind, note, created_at: new Date().toISOString(), acknowledged_at: null, resolved_at: null, coach_reply: "" };
      await update({ ...latest.current, reports: [...latest.current.reports.filter((item) => item.athlete_id !== athleteId), report] });
      return;
    }
    if (!supabase || !athleteId) throw new Error("Only athletes can send this.");
    const { data: saved, error: saveError } = await supabase
      .from("athlete_reports")
      .insert({ athlete_id: athleteId, kind, note })
      .select("*")
      .single();
    if (saveError) throw toSaveError(saveError);
    await update({ ...latest.current, reports: [saved as AthleteReport] });
  }, [athleteId, demoMode, update]);

  const stampReport = useCallback(async (id: string, column: "acknowledged_at" | "resolved_at") => {
    const stamp = new Date().toISOString();
    if (supabase && userId) {
      const { error: saveError } = await supabase.from("athlete_reports").update({ [column]: stamp }).eq("id", id).select("id").single();
      if (saveError) throw toSaveError(saveError);
    }
    const reports = latest.current.reports.map((report) => report.id === id ? { ...report, [column]: stamp } : report);
    await update({ ...latest.current, reports: reports.filter((report) => !report.resolved_at) });
  }, [update, userId]);
  const acknowledgeReport = useCallback((id: string) => stampReport(id, "acknowledged_at"), [stampReport]);
  const resolveReport = useCallback((id: string) => stampReport(id, "resolved_at"), [stampReport]);

  const replyToReport = useCallback(async (id: string, reply: string) => {
    const change = { coach_reply: reply, acknowledged_at: reply ? new Date().toISOString() : null };
    if (supabase && userId) {
      const { error: saveError } = await supabase.from("athlete_reports").update(change).eq("id", id).select("id").single();
      if (saveError) throw toSaveError(saveError);
    }
    await update({ ...latest.current, reports: latest.current.reports.map((report) => report.id === id ? { ...report, ...change } : report) });
  }, [update, userId]);

  const setWeekExcused = useCallback(async (passAthleteId: string, weekStart: string, excused: boolean) => {
    const pass = { athlete_id: passAthleteId, week_start: weekStart };
    if (supabase && userId) {
      const { error: saveError } = excused
        ? await supabase.from("week_passes").upsert(pass)
        : await supabase.from("week_passes").delete().match(pass);
      if (saveError) throw toSaveError(saveError);
    }
    const others = latest.current.passes.filter((item) => item.athlete_id !== passAthleteId || item.week_start !== weekStart);
    await update({ ...latest.current, passes: excused ? [...others, pass] : others });
  }, [update, userId]);

  const saveRace = useCallback(async (race: { name: string; race_date: string } | null) => {
    if (!athleteId || (!demoMode && !supabase)) throw new Error("Only athletes can set their goal race.");
    if (demoMode || !supabase) {
      await update({ ...latest.current, races: [...latest.current.races.filter((item) => item.athlete_id !== athleteId), ...(race ? [{ ...race, athlete_id: athleteId }] : [])] });
      return;
    }
    const { error: saveError } = race
      ? await supabase.from("goal_races").upsert({ ...race, athlete_id: athleteId })
      : await supabase.from("goal_races").delete().eq("athlete_id", athleteId);
    if (saveError) throw toSaveError(saveError);
    await update({ ...latest.current, races: race ? [{ ...race, athlete_id: athleteId }] : [] });
  }, [athleteId, demoMode, update]);

  // The demo keeps both sides together. Real accounts only ever load the side being shown.
  const shown = useMemo(() => {
    if (!demoMode || !athleteId) return data;
    const isOwn = (item: { athlete_id: string }) => item.athlete_id === athleteId;
    return { ...data, reports: data.reports.filter(isOwn), passes: data.passes.filter(isOwn), races: data.races.filter(isOwn) };
  }, [athleteId, data, demoMode]);

  const value = useMemo(() => ({
    ...shown, error, refresh: load, saveSettings, sendReport, acknowledgeReport, replyToReport, resolveReport, setWeekExcused, saveRace
  }), [shown, error, load, saveSettings, sendReport, acknowledgeReport, replyToReport, resolveReport, setWeekExcused, saveRace]);

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamContextValue {
  const context = useContext(TeamContext);
  if (!context) throw new Error("useTeam must be used inside TeamProvider.");
  return context;
}
