import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { isCurrent, sortAnnouncements } from "@/lib/announcements";
import { useAppData } from "@/lib/AppContext";
import { addDays, toISODate } from "@/lib/mileage";
import { supabase } from "@/lib/supabase";
import type { Announcement, AnnouncementDraft } from "@/types";

const DEMO_KEY = "@stride-coach/demo-announcements-v2";
const COLUMNS = "id, category, title, body, event_date, event_time, location, pinned, created_at, updated_at, announcement_receipts(*)";
const COACH_NOT_SET_UP = "Messages needs a database update. Run the latest supabase/schema.sql in Supabase, then refresh.";
const ATHLETE_NOT_SET_UP = "Messages isn’t available yet. Check with your coach.";
const LOAD_FAILED = "Couldn’t load messages. Check your connection and try again.";

interface MessagesContextValue {
  announcements: Announcement[];
  /** Current messages and events the signed-in athlete hasn't answered. Always empty for coaches. */
  unconfirmed: Announcement[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  save: (draft: AnnouncementDraft, id?: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  confirm: (id: string) => Promise<void>;
  /** Answers an event as the signed-in athlete. */
  answer: (id: string, going: boolean) => Promise<void>;
}

const MessagesContext = createContext<MessagesContextValue | null>(null);

// Databases from before events have no "going".
type AnnouncementRow = Omit<Announcement, "confirmedAthleteIds" | "answers"> & { announcement_receipts: { athlete_id: string; going?: boolean | null }[] | null };

function fromRow({ announcement_receipts: receipts, ...row }: AnnouncementRow): Announcement {
  return {
    ...row,
    event_time: row.event_time ? row.event_time.slice(0, 5) : null,
    confirmedAthleteIds: (receipts ?? []).map((receipt) => receipt.athlete_id),
    answers: Object.fromEntries((receipts ?? []).flatMap((receipt) => typeof receipt.going === "boolean" ? [[receipt.athlete_id, receipt.going]] : []))
  };
}

const DEMO_ID = "demo-announcement";

/** Changes daily, and whenever the samples do. */
const getDemoDay = () => `v2:${toISODate(new Date())}`;

interface DemoStore {
  day: string;
  items: Announcement[];
}

function makeDemoAnnouncements(athleteIds: string[]): Announcement[] {
  const now = new Date().toISOString();
  const today = toISODate(new Date());
  const base = { body: "", event_date: null, event_time: null, location: "", pinned: false, created_at: now, updated_at: now, confirmedAthleteIds: [], answers: {} };
  const answer = (going: number[], cannot: number[] = []) => {
    const pairs = [...going.map((index) => [athleteIds[index], true]), ...cannot.map((index) => [athleteIds[index], false])].filter(([id]) => id) as [string, boolean][];
    return { answers: Object.fromEntries(pairs), confirmedAthleteIds: pairs.map(([id]) => id) };
  };
  return [
    { ...base, id: `${DEMO_ID}-today`, category: "meeting", title: "Team meeting", event_date: today, event_time: "18:00", location: "Clubhouse", ...answer([0, 1, 2]) },
    { ...base, id: `${DEMO_ID}-practice`, category: "practice", title: "Team practice", body: "Bring trail shoes. We start by the north parking lot.", event_date: addDays(today, 3), event_time: "07:30", location: "Riverside Park", ...answer([1, 2]) },
    { ...base, id: `${DEMO_ID}-meetup`, category: "meetup", title: "Coffee meet-up", event_date: addDays(today, 10), event_time: "09:00", location: "Corner Cafe", ...answer([2], [1]) },
    { ...base, id: `${DEMO_ID}-race`, category: "race", title: "City Half Marathon", event_date: addDays(today, 18), event_time: "08:00", location: "Main Street", ...answer([2]) },
    { ...base, id: `${DEMO_ID}-track`, category: "general", title: "Track is closed this week", body: "Run your workout on the river path instead. It’s marked every half mile.", ...answer([]), confirmedAthleteIds: athleteIds.slice(1, 3) }
  ];
}

export function MessagesProvider({ children }: { children: React.ReactNode }) {
  const { activeRole, athleteProfile, athletes, demoMode, loading: appLoading, session } = useAppData();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  // The coach whose messages this workspace shows.
  const coachId = !session ? null : activeRole === "coach" ? session.user.id : athleteProfile?.coach_id ?? null;
  const demoAthletes = useRef(athletes);
  demoAthletes.current = athletes;

  const load = useCallback(async () => {
    // Switching workspace or account mid-request must not show the wrong team's messages.
    const request = ++latestRequest.current;
    const isLatest = () => request === latestRequest.current;
    try {
      if (demoMode) {
        const raw = await AsyncStorage.getItem(DEMO_KEY);
        const today = getDemoDay();
        const stored = raw ? JSON.parse(raw) as DemoStore : null;
        // The samples start fresh each day so their dates stay ahead. Added messages are kept.
        const items = stored?.day === today ? stored.items : [
          ...(stored?.items.filter((item) => !item.id.startsWith(DEMO_ID)) ?? []),
          ...makeDemoAnnouncements(demoAthletes.current.map((athlete) => athlete.id))
        ];
        if (isLatest()) setAnnouncements(items);
      } else if (supabase && coachId) {
        const { data, error: loadError } = await supabase
          .from("announcements")
          .select(COLUMNS)
          .eq("coach_id", coachId)
          .order("updated_at", { ascending: false })
          .limit(100);
        if (!isLatest()) return;
        if (loadError) {
          // The rest of the app keeps working on databases that predate Messages.
          const missingTable = loadError.code === "PGRST205" || loadError.code === "42P01";
          setError(!missingTable ? LOAD_FAILED : activeRole === "coach" ? COACH_NOT_SET_UP : ATHLETE_NOT_SET_UP);
          return;
        }
        setAnnouncements((data as AnnouncementRow[]).map(fromRow));
      }
      if (isLatest()) setError(null);
    } catch {
      if (isLatest()) setError(LOAD_FAILED);
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [activeRole, coachId, demoMode]);

  useEffect(() => {
    if (appLoading) return;
    setAnnouncements([]);
    setError(null);
    if (!demoMode && !coachId) {
      latestRequest.current += 1;
      setLoading(false);
      return;
    }
    setLoading(true);
    void load();
  }, [appLoading, coachId, demoMode, load]);

  // Messages can be urgent, so check again whenever the app comes back into view.
  useEffect(() => {
    if (demoMode || !coachId) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => subscription.remove();
  }, [coachId, demoMode, load]);

  const updateDemo = useCallback(async (next: Announcement[]) => {
    await AsyncStorage.setItem(DEMO_KEY, JSON.stringify({ day: getDemoDay(), items: next } satisfies DemoStore));
    setAnnouncements(next);
  }, []);

  const save = useCallback(async (draft: AnnouncementDraft, id?: string) => {
    if (demoMode) {
      const now = new Date().toISOString();
      const existing = announcements.find((item) => item.id === id);
      const { pinned: _pinned, ...content } = draft;
      const changed = !existing || (Object.keys(content) as (keyof typeof content)[]).some((key) => existing[key] !== content[key]);
      const saved: Announcement = {
        ...draft,
        id: existing?.id ?? `announcement-${Date.now()}`,
        created_at: existing?.created_at ?? now,
        updated_at: changed ? now : existing.updated_at,
        confirmedAthleteIds: changed ? [] : existing.confirmedAthleteIds,
        answers: changed ? {} : existing.answers
      };
      await updateDemo([saved, ...announcements.filter((item) => item.id !== saved.id)]);
      return;
    }
    if (!supabase || !session) throw new Error("Sign in as the coach to send a message.");
    const query = id
      ? supabase.from("announcements").update(draft).eq("id", id)
      : supabase.from("announcements").insert(draft);
    const { error: saveError } = await query.select("id").single();
    if (saveError?.code === "23514") throw new Error("Meetings and meet-ups need a database update. Run the latest supabase/schema.sql in Supabase, then try again.");
    if (saveError) throw new Error("Your message wasn’t sent. Check your connection and try again.");
    await load();
  }, [announcements, demoMode, load, session, updateDemo]);

  const remove = useCallback(async (id: string) => {
    const next = announcements.filter((item) => item.id !== id);
    if (demoMode) {
      await updateDemo(next);
      return;
    }
    if (!supabase || !session) throw new Error("Sign in as the coach to delete a message.");
    const { error: removeError } = await supabase.from("announcements").delete().eq("id", id);
    if (removeError) throw new Error("The message wasn’t deleted. Check your connection and try again.");
    setAnnouncements((current) => current.filter((item) => item.id !== id));
  }, [announcements, demoMode, session, updateDemo]);

  const athleteId = activeRole === "athlete" ? athleteProfile?.id ?? null : null;
  const confirm = useCallback(async (id: string) => {
    if (demoMode && athleteId) {
      await updateDemo(announcements.map((item) => item.id === id ? { ...item, confirmedAthleteIds: [...new Set([...item.confirmedAthleteIds, athleteId])] } : item));
      return;
    }
    if (!supabase || !athleteId) throw new Error("Only athletes can confirm a message.");
    const { error: confirmError } = await supabase
      .from("announcement_receipts")
      .upsert({ announcement_id: id, athlete_id: athleteId }, { onConflict: "announcement_id,athlete_id", ignoreDuplicates: true });
    if (confirmError) throw new Error("That wasn’t saved. Check your connection and try again.");
    setAnnouncements((current) => current.map((item) => item.id === id && !item.confirmedAthleteIds.includes(athleteId)
      ? { ...item, confirmedAthleteIds: [...item.confirmedAthleteIds, athleteId] }
      : item));
  }, [announcements, athleteId, demoMode, updateDemo]);

  const answer = useCallback(async (id: string, going: boolean) => {
    const mark = (item: Announcement): Announcement => item.id !== id || !athleteId ? item : {
      ...item,
      confirmedAthleteIds: [...new Set([...item.confirmedAthleteIds, athleteId])],
      answers: { ...item.answers, [athleteId]: going }
    };
    if (demoMode && athleteId) {
      await updateDemo(announcements.map(mark));
      return;
    }
    if (!supabase || !athleteId) throw new Error("Only athletes can answer an event.");
    const receipts = () => supabase!.from("announcement_receipts");
    const { data, error: updateError } = await receipts().update({ going }).eq("announcement_id", id).eq("athlete_id", athleteId).select("athlete_id");
    const { error: insertError } = updateError || data.length ? { error: null } : await receipts().insert({ announcement_id: id, athlete_id: athleteId, going });
    const failure = updateError ?? insertError;
    // The column, or permission to change it, is missing until the database is updated.
    if (failure && ["PGRST204", "42703", "42501"].includes(failure.code)) throw new Error("Answers aren’t available yet. Let your coach know.");
    if (failure) throw new Error("That wasn’t saved. Check your connection and try again.");
    setAnnouncements((current) => current.map(mark));
  }, [announcements, athleteId, demoMode, updateDemo]);

  const value = useMemo(() => {
    const today = toISODate(new Date());
    const sorted = sortAnnouncements(announcements, today);
    return {
      announcements: sorted,
      unconfirmed: athleteId ? sorted.filter((item) => isCurrent(item, today) && !item.confirmedAthleteIds.includes(athleteId)) : [],
      loading,
      error,
      refresh: load,
      save,
      remove,
      confirm,
      answer
    };
  }, [announcements, athleteId, loading, error, load, save, remove, confirm, answer]);

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export function useMessages(): MessagesContextValue {
  const context = useContext(MessagesContext);
  if (!context) throw new Error("useMessages must be used inside MessagesProvider.");
  return context;
}
