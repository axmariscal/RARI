// Preview of the real athlete screen with in-memory sample data, so it can be
// checked without signing in. Nothing is saved. Development builds only.
import { useState } from "react";
import { Redirect } from "expo-router";
import { AccountSheet } from "@/components/athlete/AccountSheet";
import { AthleteTraining } from "@/components/athlete/AthleteTraining";
import { addDays, toISODate } from "@/lib/mileage";
import type { Athlete, Workout, WorkoutActivityType } from "@/types";

const athlete: Athlete = { id: "preview", name: "Maya Chen", avatar_url: null };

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
      athlete_id: athlete.id,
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
  const [accountOpen, setAccountOpen] = useState(false);
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <>
      <AthleteTraining
        athlete={athlete}
        workouts={workouts}
        error={null}
        onOpenAccount={() => setAccountOpen(true)}
        onUpdateCompletion={async (id, completed, miles) => setWorkouts((current) => current.map((workout) => workout.id === id
          ? { ...workout, completed_at: completed ? new Date().toISOString() : null, actual_miles: completed ? miles : null }
          : workout))}
      />
      <AccountSheet
        visible={accountOpen}
        athlete={athlete}
        uploading={false}
        error={null}
        onClose={() => setAccountOpen(false)}
        onChoosePhoto={() => undefined}
        onOpenCoachWorkspace={() => setAccountOpen(false)}
        onSignOut={() => setAccountOpen(false)}
      />
    </>
  );
}
