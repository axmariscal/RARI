import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { RunFacts } from "@/components/schedule/RunFacts";
import { getErrorMessage } from "@/lib/errors";
import { formatMiles } from "@/lib/mileage";
import { getRunFacts, PLACE_LABELS } from "@/lib/runFacts";
import { getEffortLabel } from "@/lib/workout";
import { useTheme } from "@/theme";
import type { Workout } from "@/types";

const QUICK_REPLIES = ["Nice work!", "Good job holding back.", "Take it easy tomorrow."];

interface Props {
  workout: Workout;
  firstName: string;
  onReply: (workoutId: string, reply: string) => Promise<void>;
}

/** What the athlete logged, and the coach's reply to it. */
export function CoachRunCard({ workout, firstName, onReply }: Props) {
  const theme = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (reply: string) => {
    setSaving(true);
    setError(null);
    try {
      await onReply(workout.id, reply);
      setDraft(null);
    } catch (caught) {
      setError(getErrorMessage(caught, "Your reply wasn’t sent. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="mb-3 rounded-3xl border border-line bg-surface p-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-bold text-ink">✓ Run complete</Text>
        <Text className={workout.actual_miles !== null ? "text-xl font-bold text-ink" : "text-sm text-muted"}>
          {workout.actual_miles !== null ? `${formatMiles(workout.actual_miles)} mi` : "Distance not logged"}
        </Text>
      </View>
      {getRunFacts(workout).length > 1 ? <View className="mt-3"><RunFacts workout={workout} /></View> : null}
      {workout.place ? <Text className="mt-2 text-base text-ink">{PLACE_LABELS[workout.place]}</Text> : null}
      {workout.effort ? <Text className="mt-2 text-base text-ink">Felt <Text className="font-bold text-accent">{getEffortLabel(workout.effort).toLocaleLowerCase()}</Text> ({workout.effort} of 5)</Text> : null}
      {workout.athlete_note ? <Text className="mt-2 text-base leading-6 text-ink">“{workout.athlete_note}”</Text> : null}

      <View className="mt-4 border-t border-line pt-4">
        {draft !== null ? (
          <>
            <TextInput
              autoFocus
              value={draft}
              onChangeText={setDraft}
              maxLength={1000}
              multiline
              textAlignVertical="top"
              placeholder={`Reply to ${firstName}`}
              placeholderTextColor={theme.muted}
              accessibilityLabel={`Reply to ${firstName}`}
              className="min-h-[88px] rounded-2xl border border-line-strong bg-panel p-4 text-base leading-6 text-ink"
            />
            <View className="mt-3 flex-row gap-3">
              <Pressable disabled={saving} accessibilityRole="button" onPress={() => setDraft(null)} className="h-11 flex-1 items-center justify-center rounded-full border border-line-strong">
                <Text className="text-sm font-semibold text-ink">Cancel</Text>
              </Pressable>
              <Pressable disabled={saving} accessibilityRole="button" onPress={() => void send(draft.trim())} className="h-11 flex-1 items-center justify-center rounded-full bg-primary">
                <Text className="text-sm font-semibold text-white">{saving ? "Sending…" : draft.trim() || !workout.coach_reply ? "Send" : "Remove reply"}</Text>
              </Pressable>
            </View>
          </>
        ) : workout.coach_reply ? (
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-sm text-muted">You replied</Text>
              <Text className="mt-0.5 text-base leading-6 text-ink">{workout.coach_reply}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Edit your reply" onPress={() => setDraft(workout.coach_reply)} className="h-11 justify-center rounded-full bg-control px-5 active:opacity-80">
              <Text className="text-sm font-semibold text-accent">Edit</Text>
            </Pressable>
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {QUICK_REPLIES.map((reply) => (
              <Pressable key={reply} disabled={saving} accessibilityRole="button" accessibilityLabel={`Send “${reply}”`} onPress={() => void send(reply)} className="h-11 justify-center rounded-full bg-control px-4 active:opacity-80">
                <Text className="text-sm font-semibold text-accent">{reply}</Text>
              </Pressable>
            ))}
            <Pressable disabled={saving} accessibilityRole="button" onPress={() => setDraft("")} className="h-11 justify-center rounded-full border border-line-strong px-4 active:opacity-80">
              <Text className="text-sm font-semibold text-ink">Write a reply</Text>
            </Pressable>
          </View>
        )}
        {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
      </View>
    </View>
  );
}
