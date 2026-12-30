import { useState } from "react";
import { AccessibilityInfo } from "react-native";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { RunLogCard } from "@/components/athlete/RunLogCard";
import { DayNotes } from "@/components/schedule/DayNotes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LogRunModal } from "@/components/workout/LogRunModal";
import { formatMiles } from "@/lib/mileage";
import { describeRestDay, getRunHighlight } from "@/lib/progress";
import { getCoachNotes } from "@/lib/runCopy";
import type { LockedWorkout, RunDetails, Workout } from "@/types";
import { getErrorMessage } from "@/lib/errors";

export type UpdateCompletion = (workoutId: string, completed: boolean, actualMiles: number | null, details?: RunDetails) => Promise<void>;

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
  onUpdateCompletion: UpdateCompletion;
  onSaveFeedback: SaveFeedback;
}

/** What opens under a day in the athlete's week: the coach's notes, and logging the run. */
export function AthleteDay({ date, today, workout, locked, workouts, lockedDates, milesThisWeek, onUpdateCompletion, onSaveFeedback }: Props) {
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

  const notes = workout ? getCoachNotes(workout.notes) : "";
  const nothingPlanned = date < today ? "Nothing was planned for this day." : "Nothing shared for this day yet. Ask your coach if you’re unsure what to do.";

  return (
    <>
      <ErrorNotice message={saveError?.date === date ? saveError.message : null} />
      {workout?.completed_at ? (
        <RunLogCard
          workout={workout}
          saving={saving}
          justFinished={finishedId === workout.id}
          highlight={getRunHighlight(workout, workouts, lockedDates)}
          onChangeMiles={(miles) => void update(workout, true, miles)}
          onEdit={() => setEditingLog(true)}
          onSaveFeedback={onSaveFeedback}
        />
      ) : null}
      {workout?.completed_at ? null : (
        <DayNotes
          notes={notes}
          empty={locked && !workout
            ? "Your coach has this day planned. It will open here."
            : !workout ? nothingPlanned
              : workout.activity_type === "rest" ? describeRestDay(milesThisWeek) : "No notes for this one."}
        >
          {canComplete && workout ? (
            <PrimaryButton
              disabled={saving}
              label={saving ? "Saving…" : `Mark ${formatMiles(workout.planned_miles ?? 0)} mi complete`}
              onPress={() => void update(workout, true, workout.planned_miles)}
            />
          ) : null}
        </DayNotes>
      )}
      {workout?.activity_type === "run" ? (
        <LogRunModal
          visible={editingLog}
          workout={workout}
          onClose={() => setEditingLog(false)}
          onSave={(completed, actualMiles, details) => onUpdateCompletion(workout.id, completed, actualMiles, details)}
        />
      ) : null}
    </>
  );
}
