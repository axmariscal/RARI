// Preview of the real athlete screens with in-memory sample data, so they can be
// checked without signing in. Nothing is saved. Development builds only.
// Add ?screen=calendar to see the calendar. The tab bar isn't part of the preview.
import { useState } from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { AthleteCalendar } from "@/components/athlete/AthleteCalendar";
import { AthleteToday } from "@/components/athlete/AthleteToday";
import { addDays, toISODate } from "@/lib/mileage";
import type { Workout, WorkoutActivityType } from "@/types";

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
      id: date,
      athlete_id: "preview",
      date,
      activity_type: activity,
      planned_miles: planRemoved ? null : miles,
      notes: planRemoved ? "" : notes,
      actual_miles: completed && offset !== -1 ? miles : null,
      completed_at: completed ? `${date}T15:00:00Z` : null
    }];
  });
}

export default function AthletePreview() {
  const [workouts, setWorkouts] = useState(makeWorkouts);
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  if (!__DEV__) return <Redirect href="/" />;

  const Preview = screen === "calendar" ? AthleteCalendar : AthleteToday;
  return (
    <Preview
      workouts={workouts}
      error={null}
      onUpdateCompletion={async (id, completed, miles) => setWorkouts((current) => current.map((workout) => workout.id === id
        ? { ...workout, completed_at: completed ? new Date().toISOString() : null, actual_miles: completed ? miles : null }
        : workout))}
    />
  );
}
