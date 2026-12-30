// Preview of the real athlete screens with in-memory sample data, so they can be
// checked without signing in. Nothing is saved. Development builds only.
// Add ?screen=calendar or ?screen=progress for those screens, or ?locked=1 to see workouts the coach hasn't shared, or ?message=1 for a team message. The tab bar isn't part of the preview.
import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { AthleteCalendar } from "@/components/athlete/AthleteCalendar";
import { ReportCard } from "@/components/athlete/ReportCard";
import { AthleteProgress } from "@/components/athlete/AthleteProgress";
import { AthleteToday } from "@/components/athlete/AthleteToday";
import { addDays, toISODate } from "@/lib/mileage";
import { NEW_WORKOUT_FIELDS } from "@/lib/workout";
import { NO_DETAILS } from "@/lib/runFacts";
import type { RunDetails, Announcement, LockedWorkout, Workout, WorkoutActivityType } from "@/types";

// Indexed by days from today. Index 4 is left open on purpose.
const samples: ([WorkoutActivityType, number | null, string] | null)[] = [
  ["run", 7, "Workout · threshold\n2 miles easy to warm up.\n3 miles at threshold: strong, but you could still say a short sentence.\n2 miles easy to finish."],
  ["run", 5, "Recovery run · easy conversational effort."],
  ["rest", null, ""],
  ["run", 14, "Long run · relaxed aerobic effort."],
  null,
  ["run", 6.25, "Soft surface if you can. Finish with 4 relaxed strides."],
  ["run", 5, ""]
];

const sampleMessage: Announcement = {
  id: "preview", category: "practice", title: "Practice moved to Riverside Park", body: "The track is closed. Meet by the north parking lot.",
  event_date: null, event_time: null, location: "", pinned: false,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(), confirmedAthleteIds: [], answers: {}
};

/** Dated copies of the sample message, answered by nobody yet. */
const sampleEvents: Announcement[] = ([[0, "meeting", "Team meeting", "18:00", "Clubhouse"], [3, "practice", "Team practice", "07:30", "Riverside Park"], [10, "meetup", "Coffee meet-up", "09:00", "Corner Cafe"], [18, "race", "City Half Marathon", "08:00", "Main Street"]] as const)
  .map(([days, category, title, time, location]) => ({ ...sampleMessage, id: title, category, title, body: "", event_date: addDays(toISODate(new Date()), days), event_time: time, location }));

function makeWorkouts(): Workout[] {
  const today = toISODate(new Date());
  return Array.from({ length: 91 }, (_, index) => index - 45).flatMap((offset) => {
    const sample = samples[((offset % 7) + 7) % 7];
    if (!sample) return [];
    const [activity, miles, notes] = sample;
    const completed = offset < 0 && activity === "run";
    // Two days ago: a completed run whose plan the coach later removed.
    const planRemoved = offset === -2;
    const date = addDays(today, offset);
    return [{
      ...NEW_WORKOUT_FIELDS,
      id: date,
      athlete_id: "preview",
      date,
      activity_type: activity,
      planned_miles: planRemoved ? null : miles,
      notes: planRemoved ? "" : notes,
      actual_miles: completed && offset !== -1 ? miles : null,
      completed_at: completed ? `${date}T15:00:00Z` : null,
      ...(offset === -1 ? { effort: 2, athlete_note: "Legs felt good.", coach_reply: "Great restraint. Save it for the weekend.", coach_replied_at: new Date().toISOString() } : {})
    }];
  });
}

export default function AthletePreview() {
  const [workouts, setWorkouts] = useState(makeWorkouts);
  const [confirmed, setConfirmed] = useState(false);
  const [events, setEvents] = useState(sampleEvents);
  const { screen, locked, message } = useLocalSearchParams<{ screen?: string; locked?: string; message?: string }>();
  if (!__DEV__) return <Redirect href="/" />;

  const today = toISODate(new Date());
  const isHidden = (workout: Workout) => locked !== undefined && workout.date >= today && workout.activity_type !== "rest" && !workout.completed_at;
  const hidden: LockedWorkout[] = workouts.filter(isHidden).map((workout) => ({
    date: workout.date,
    activity_type: workout.activity_type,
    releases_at: new Date(`${workout.date}T06:00:00`).toISOString()
  }));
  const update = (id: string, change: Partial<Workout>) => setWorkouts((current) => current.map((workout) => workout.id === id ? { ...workout, ...change } : workout));
  const shared = {
    workouts: workouts.filter((workout) => !isHidden(workout)),
    locked: hidden,
    error: null,
    onUpdateCompletion: async (id: string, completed: boolean, miles: number | null, details?: RunDetails) => update(id, completed
      ? { completed_at: new Date().toISOString(), actual_miles: miles, ...details }
      : { completed_at: null, actual_miles: null, effort: null, athlete_note: "", ...NO_DETAILS }),
    onSaveFeedback: async (id: string, effort: number | null, note: string) => update(id, { effort, athlete_note: note })
  };

  if (screen === "calendar") return <AthleteCalendar {...shared} />;
  const race = { athlete_id: "preview", name: "Boston Marathon", race_date: addDays(today, 42) };
  if (screen === "progress") return <AthleteProgress {...shared} excusedWeeks={[]} race={race} onAddRace={() => {}} onBack={() => router.replace("/prototype/today")} />;
  return (
    <AthleteToday
      {...shared}
      name="Maya Chen"
      message={message && !confirmed ? sampleMessage : undefined}
      onConfirmMessage={async () => setConfirmed(true)}
      events={events}
      athleteId="preview"
      onAnswerEvent={async (id, going) => setEvents((current) => current.map((event) => event.id === id ? { ...event, answers: { preview: going } } : event))}
      onSeeEvents={() => {}}
      excusedWeeks={[]}
      race={race}
      onSeeProgress={() => router.push("/prototype/today?screen=progress")}
      footer={<ReportCard onSend={async () => {}} onResolve={async () => {}} />}
    />
  );
}
