import { useState, type ReactNode } from "react";
import { AccessibilityInfo } from "react-native";
import { LockedDay } from "@/components/athlete/LockedDay";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { ShowWorkout } from "@/components/athlete/ShowWorkout";
import { RunLogCard, type WeekProgress } from "@/components/athlete/RunLogCard";
import { WorkoutSummary } from "@/components/schedule/WorkoutSummary";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LogRunModal } from "@/components/workout/LogRunModal";
import { formatMiles } from "@/lib/mileage";
import { describeRestDay, getRunHighlight } from "@/lib/progress";
import { hasWorkoutPlan } from "@/lib/workout";
import type { LockedWorkout, Workout } from "@/types";
import { getErrorMessage } from "@/lib/errors";

export type UpdateCompletion = (workoutId: string, completed: boolean, actualMiles: number | null) => Promise<void>;

interface Props {
  date: string;
  today: string;
  workout?: Workout;
  /** Set when the coach has planned this day but not shared it yet. */
  locked?: LockedWorkout;
  /** Every workout the athlete can see, for comparing this run with earlier ones. */
  workouts: Workout[];
  lockedDates: string[];
  milesThisWeek: number;
  /** Shows how far along the week is once the run is done. */
  week?: WeekProgress;
  /** Shown under a finished run. */
  afterRun?: ReactNode;
  onUpdateCompletion: UpdateCompletion;
  onSaveFeedback: SaveFeedback;
}

/** The athlete's view of one day, including logging the run. */
export function AthleteDay({ date, today, workout, locked, workouts, lockedDates, milesThisWeek, week, afterRun, onUpdateCompletion, onSaveFeedback }: Props) {
  const [editingLog, setEditingLog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finishedId, setFinishedId] = useState<string | null>(null);
  // Tied to its date so the message disappears when the athlete moves on.
  const [saveError, setSaveError] = useState<{ date: string; message: string } | null>(null);
  const canComplete = workout?.activity_type === "run" && !workout.completed_at && date <= today;

  const update = async (target: Workout, completed: boolean, miles: number | null) => {
    setSaving(true);
    setSaveError(null);
    // Before saving, so the finished card knows to celebrate the moment it appears.
    const finishing = completed && !target.completed_at;
    if (finishing) setFinishedId(target.id);
    try {
      await onUpdateCompletion(target.id, completed, miles);
      if (finishing) AccessibilityInfo.announceForAccessibility("Run complete");
    } catch (caught) {
      if (finishing) setFinishedId(null);
      setSaveError({
        date: target.date,
        message: getErrorMessage(caught, "Your run wasn’t saved. Check your connection and try again.")
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ErrorNotice message={saveError?.date === date ? saveError.message : null} />
      {workout?.completed_at ? (
        <RunLogCard
          workout={workout}
          saving={saving}
          justFinished={finishedId === workout.id}
          week={week}
          highlight={getRunHighlight(workout, workouts, lockedDates)}
          onChangeMiles={(miles) => void update(workout, true, miles)}
          onEdit={() => setEditingLog(true)}
          onUndo={() => void update(workout, false, null)}
          onSaveFeedback={onSaveFeedback}
        />
      ) : null}
      {workout?.completed_at ? afterRun : null}
      {workout?.completed_at
        ? hasWorkoutPlan(workout) ? <ShowWorkout key={workout.id} workout={workout} /> : null
        : locked && !workout ? <LockedDay locked={locked} /> : <WorkoutSummary
        workout={workout}
        emptyMessage={date < today ? "Nothing was planned for this day." : "Nothing shared for this day yet. Ask your coach if you’re unsure what to do."}
        noNotesMessage={workout?.activity_type === "rest" ? describeRestDay(milesThisWeek) : undefined}
        action={canComplete && workout ? (
          <PrimaryButton
            disabled={saving}
            label={saving ? "Saving…" : `Mark ${formatMiles(workout.planned_miles ?? 0)} mi complete`}
            onPress={() => void update(workout, true, workout.planned_miles)}
          />
        ) : undefined}
      />}
      {workout?.activity_type === "run" ? (
        <LogRunModal
          visible={editingLog}
          workout={workout}
          onClose={() => setEditingLog(false)}
          onSave={(completed, actualMiles) => onUpdateCompletion(workout.id, completed, actualMiles)}
        />
      ) : null}
    </>
  );
}
