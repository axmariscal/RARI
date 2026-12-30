import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { TimePicker } from "@/components/ui/TimePicker";
import type { WorkoutOptions } from "@/lib/AppContext";
import { describeSettings } from "@/lib/release";
import { getRunType, getRunTypeFromNotes } from "@/lib/workout";
import type { CoachSettings, RunType, Workout, WorkoutActivityType, WorkoutReleaseMode } from "@/types";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme";

interface Props {
  visible: boolean;
  dateLabel: string;
  workout?: Workout;
  settings: CoachSettings;
  onClose: () => void;
  onSave: (activityType: WorkoutActivityType, miles: number | null, notes: string, options: WorkoutOptions) => Promise<void>;
  onRemove: () => Promise<void>;
}

const activityTypes: { value: WorkoutActivityType; label: string }[] = [
  { value: "run", label: "Run" },
  { value: "rest", label: "Rest day" },
  { value: "cross_training", label: "Cross-training" }
];

const runTypes: { value: RunType; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "workout", label: "Workout" },
  { value: "long", label: "Long run" }
];

const releaseModes: { value: WorkoutReleaseMode | "default"; label: string }[] = [
  { value: "default", label: "Usual" },
  { value: "immediate", label: "Right away" },
  { value: "night_before", label: "Night before" },
  { value: "day_of", label: "On the day" },
  { value: "manual", label: "When I release it" }
];

export function EditWorkoutModal({ visible, dateLabel, workout, settings, onClose, onSave, onRemove }: Props) {
  const theme = useTheme();
  const [activityType, setActivityType] = useState<WorkoutActivityType>("run");
  const [miles, setMiles] = useState("");
  const [notes, setNotes] = useState("");
  const [runType, setRunType] = useState<RunType>("easy");
  const [releaseMode, setReleaseMode] = useState<WorkoutReleaseMode | null>(null);
  const [releaseTime, setReleaseTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setActivityType(workout?.activity_type ?? "run");
      setMiles(workout?.planned_miles == null ? "" : String(workout.planned_miles));
      setNotes(workout?.notes ?? "");
      setRunType(workout ? getRunType(workout) : "easy");
      setReleaseMode(workout?.release_mode ?? null);
      setReleaseTime(workout?.release_time ?? settings.release_time);
      setConfirmRemove(false);
      setError(null);
    }
    // Only when the editor opens. A failed save rolls `workout` back, and resetting
    // then would wipe the error and everything the coach typed.
  }, [visible]);

  const hasPlan = workout !== undefined && (
    workout.activity_type !== "run" || workout.planned_miles !== null
  );
  const isCompletedRun = workout?.activity_type === "run" && workout.completed_at !== null;

  const timedRelease = releaseMode === "night_before" || releaseMode === "day_of";

  const save = async () => {
    let plannedMiles: number | null = null;
    if (activityType === "run") {
      const parsedMiles = Number(miles);
      if (miles.trim() === "" || !Number.isFinite(parsedMiles) || parsedMiles <= 0) {
        setError("Enter planned run mileage greater than zero, or choose rest/cross-training.");
        return;
      }
      plannedMiles = parsedMiles;
    }
    if (isCompletedRun && activityType !== "run") {
      setError("A completed run cannot be changed to another activity. Remove the plan to keep its run log.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(activityType, plannedMiles, notes.trim(), {
        release_mode: releaseMode,
        release_time: timedRelease ? releaseTime : null,
        run_type: activityType === "run" && runType !== getRunTypeFromNotes(notes.trim()) ? runType : null
      });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to save this workout."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setError(null);
    try {
      await onRemove();
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, "Unable to remove this workout."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close workout editor">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="grow-0 rounded-t-[32px] md:rounded-[32px]"
          contentContainerClassName="px-6 pb-10 pt-5 md:p-8"
        >
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-track md:hidden" />
          <Text className="text-2xl font-bold text-ink">{hasPlan ? "Edit planned activity" : "Plan an activity"}</Text>
          <Text className="mt-1 text-sm text-muted">{dateLabel}</Text>

          <Text className="mb-2 mt-7 text-sm font-semibold text-ink">Activity</Text>
          <View className="flex-row gap-2">
            {activityTypes.map(({ value, label }) => {
              const selected = activityType === value;
              const disabled = isCompletedRun && value !== "run";
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled || saving}
                  onPress={() => {
                    setActivityType(value);
                    if (value !== "run") setMiles("");
                    setError(null);
                  }}
                  className={`flex-1 items-center justify-center rounded-xl border px-2 py-3 ${selected ? "border-accent bg-accent-soft" : disabled ? "border-line bg-control" : "border-line-strong bg-surface"}`}
                >
                  <Text className={`text-xs font-semibold ${selected ? "text-accent" : disabled ? "text-faint" : "text-ink"}`}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {activityType === "run" ? (
            <>
              <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Type of run</Text>
              <ChoiceChips options={runTypes} value={runType} disabled={saving} onChange={setRunType} />
              <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Planned miles</Text>
              <View className="flex-row items-center rounded-2xl border border-line-strong bg-panel px-4">
                <TextInput
                  value={miles}
                  onChangeText={setMiles}
                  keyboardType="decimal-pad"
                  placeholder="Enter miles"
                  className="min-h-14 flex-1 text-[18px] text-ink"
                  accessibilityLabel="Planned miles"
                />
                <Text className="font-semibold text-muted">mi</Text>
              </View>
              {isCompletedRun ? (
                <Text className="mt-2 text-xs leading-5 text-muted">
                  Saving a plan change will keep the athlete's completion and actual mileage.
                </Text>
              ) : null}
            </>
          ) : (
            <Text className="mt-4 text-xs leading-5 text-muted">
              {activityType === "rest"
                ? "This is an explicitly planned rest day; it is different from leaving the day open."
                : "No running miles are assigned. Add the cross-training session details below."}
            </Text>
          )}

          <Text className="mb-2 mt-5 text-sm font-semibold text-ink">
            {activityType === "run" ? "Workout notes" : "Session details (optional)"}
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            textAlignVertical="top"
            placeholder={activityType === "cross_training" ? "For example: 45 min cycling or mobility work" : "Add coaching cues, route ideas, or anything else to remember…"}
            placeholderTextColor={theme.muted}
            className="min-h-[130px] rounded-2xl border border-line-strong bg-panel p-4 text-base leading-6 text-ink"
            accessibilityLabel={activityType === "run" ? "Workout notes" : "Session details"}
          />

          {activityType !== "rest" && !isCompletedRun ? (
            <>
              <Text className="mb-2 mt-5 text-sm font-semibold text-ink">When the athlete sees it</Text>
              <ChoiceChips options={releaseModes} value={releaseMode ?? "default"} disabled={saving} onChange={(value) => setReleaseMode(value === "default" ? null : value)} />
              {timedRelease ? <View className="mt-3"><TimePicker label="Release at" value={releaseTime} onChange={setReleaseTime} /></View> : null}
              {releaseMode === null ? <Text className="mt-2 text-xs leading-5 text-muted">Your usual setting: {describeSettings(settings)}.</Text> : null}
            </>
          ) : null}

          {confirmRemove ? (
            <View className="mt-5 rounded-2xl border border-line-strong bg-panel p-4">
              <Text className="text-sm font-semibold leading-5 text-ink">
                Remove this activity from the plan?{isCompletedRun ? " The completed-run history and actual mileage will be kept." : ""}
              </Text>
              <View className="mt-3 flex-row gap-2">
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => setConfirmRemove(false)} className="h-10 flex-1 items-center justify-center rounded-full border border-line-strong bg-surface">
                  <Text className="text-sm font-semibold text-ink">Keep it</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void remove()} className="h-10 flex-1 items-center justify-center rounded-full bg-danger-fill">
                  <Text className="text-sm font-semibold text-white">{saving ? "Removing…" : "Remove from plan"}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving || confirmRemove} onPress={() => void save()} className={`h-12 flex-1 items-center justify-center rounded-full ${saving || confirmRemove ? "bg-disabled" : "bg-primary"}`}>
              <Text className="font-semibold text-white">{saving ? "Saving…" : "Save activity"}</Text>
            </Pressable>
          </View>
          {hasPlan && !confirmRemove ? (
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => setConfirmRemove(true)} className="mt-4 items-center py-2">
              <Text className="text-sm font-semibold text-danger">Remove from plan</Text>
            </Pressable>
          ) : null}
        </ScrollView>
    </BottomSheet>
  );
}
