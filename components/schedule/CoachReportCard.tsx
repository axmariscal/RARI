import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getErrorMessage } from "@/lib/errors";
import { getReportLabel } from "@/lib/roster";
import type { AthleteReport } from "@/types";

interface Props {
  firstName: string;
  report?: AthleteReport;
  /** Name of the week on screen, such as "this week". */
  weekLabel: string;
  excused: boolean;
  onAcknowledge: (id: string) => Promise<void>;
  onExcuse: (excused: boolean) => Promise<void>;
}

/** An athlete's injury, illness or time away, and the pass that keeps their weeks on plan going. */
export function CoachReportCard({ firstName, report, weekLabel, excused, onAcknowledge, onExcuse }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(getErrorMessage(caught, "That wasn’t saved. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className={report ? "mb-3 rounded-3xl border border-line bg-surface p-5" : "mt-2"}>
      {report ? (
        <>
          <Text className="text-base font-bold text-ink">{firstName} is {getReportLabel(report.kind).toLocaleLowerCase()}</Text>
          {report.note ? <Text className="mt-1 text-base leading-6 text-ink">“{report.note}”</Text> : null}
          <Text className="mt-1 text-sm text-muted">Since {new Date(report.created_at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</Text>
        </>
      ) : null}
      <View className={`flex-row flex-wrap gap-2 ${report ? "mt-4" : "justify-center"}`}>
        {report && !report.acknowledged_at ? (
          <Pressable disabled={busy} accessibilityRole="button" onPress={() => void run(() => onAcknowledge(report.id))} className="h-11 justify-center rounded-full bg-primary px-5 active:opacity-80">
            <Text className="text-sm font-semibold text-white">I’ve seen this</Text>
          </Pressable>
        ) : null}
        <Pressable disabled={busy} accessibilityRole="button" onPress={() => void run(() => onExcuse(!excused))} className={`h-11 justify-center rounded-full px-5 active:opacity-80 ${report ? "bg-control" : ""}`}>
          <Text className="text-sm font-semibold text-accent">{excused ? `Excused ${weekLabel} · Undo` : `Excuse ${weekLabel}`}</Text>
        </Pressable>
      </View>
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}
