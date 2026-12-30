import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ReportModal } from "@/components/athlete/ReportModal";
import { getErrorMessage } from "@/lib/errors";
import type { AthleteReport, ReportKind } from "@/types";

interface Props {
  report?: AthleteReport;
  onSend: (kind: ReportKind, note: string) => Promise<void>;
  onResolve: (id: string) => Promise<void>;
}

const states: Record<ReportKind, { title: string; done: string }> = {
  injury: { title: "You’re marked as injured", done: "I’m better" },
  illness: { title: "You’re marked as sick", done: "I’m better" },
  away: { title: "You’re marked as away", done: "I’m back" }
};

/** Lets an athlete say they can't train, and say when they can again. */
export function ReportCard({ report, onSend, onResolve }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolve = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await onResolve(id);
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t saved. Try again."));
    } finally {
      setBusy(false);
    }
  };

  if (!report) {
    return (
      <>
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} className="mt-2 h-12 items-center justify-center">
          <Text className="text-sm font-semibold text-accent">Hurt, sick or away? Tell your coach</Text>
        </Pressable>
        <ReportModal visible={open} onClose={() => setOpen(false)} onSend={onSend} />
      </>
    );
  }
  return (
    <View className="mt-3 rounded-3xl border border-line bg-surface p-5">
      <View className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-base font-bold text-ink">{states[report.kind].title}</Text>
          <Text className="mt-0.5 text-sm text-muted">{report.acknowledged_at ? "Your coach has seen this" : "Sent to your coach"}</Text>
        </View>
        <Pressable disabled={busy} accessibilityRole="button" onPress={() => void resolve(report.id)} className="h-11 justify-center rounded-full bg-control px-5 active:opacity-80">
          <Text className="text-sm font-semibold text-accent">{busy ? "Saving…" : states[report.kind].done}</Text>
        </Pressable>
      </View>
      {report.coach_reply ? (
        <View className="mt-3 rounded-2xl bg-accent-soft p-4">
          <Text className="text-sm font-semibold text-accent">Your coach</Text>
          <Text className="mt-1 text-base leading-6 text-ink">{report.coach_reply}</Text>
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}
