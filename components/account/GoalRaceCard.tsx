import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { DateGrid } from "@/components/messages/DateGrid";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getErrorMessage } from "@/lib/errors";
import { fromISODate } from "@/lib/mileage";
import { useTheme } from "@/theme";
import type { GoalRace } from "@/types";

interface Props {
  race?: GoalRace;
  onSave: (race: { name: string; race_date: string } | null) => Promise<void>;
}

/** The race an athlete is training for, counted down on their Today screen. */
export function GoalRaceCard({ race, onSave }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(race?.name ?? "");
    setDate(race?.race_date ?? null);
    setError(null);
    // Only when the sheet opens, so a refresh can't replace what's being typed.
  }, [open]);

  const run = async (next: { name: string; race_date: string } | null) => {
    setBusy(true);
    setError(null);
    try {
      await onSave(next);
      setOpen(false);
    } catch (caught) {
      setError(getErrorMessage(caught, "Your race wasn’t saved. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!name.trim() || !date) {
      setError("Add the race name and choose its date.");
      return;
    }
    void run({ name: name.trim(), race_date: date });
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={race ? `Goal race, ${race.name}. Edit` : "Add a goal race"} onPress={() => setOpen(true)} className="mt-4 min-h-14 flex-row items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-3 active:opacity-80">
        <View className="min-w-0 flex-1">
          <Text className="font-semibold text-ink">{race ? race.name : "Goal race"}</Text>
          <Text className="mt-0.5 text-sm text-muted">{race ? fromISODate(race.race_date).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "Count down to it on your Today screen"}</Text>
        </View>
        <Text className="text-sm font-semibold text-accent">{race ? "Edit" : "Add"}</Text>
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} closeLabel="Close">
        <ScrollView keyboardShouldPersistTaps="handled" className="grow-0 rounded-t-[32px]" contentContainerClassName="px-6 pb-10 pt-6 md:px-8">
          <Text accessibilityRole="header" className="mb-5 text-2xl font-bold text-ink">Goal race</Text>
          <TextInput value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Boston Marathon" placeholderTextColor={theme.muted} accessibilityLabel="Race name" className="mb-4 min-h-14 rounded-2xl border border-line-strong bg-panel px-4 text-[16px] text-ink" />
          <DateGrid value={date} onChange={setDate} />
          {error ? <Text accessibilityRole="alert" className="mt-3 text-sm text-danger">{error}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable disabled={busy} accessibilityRole="button" onPress={() => setOpen(false)} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
              <Text className="font-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable disabled={busy} accessibilityRole="button" onPress={save} className="h-12 flex-1 items-center justify-center rounded-full bg-primary">
              <Text className="font-semibold text-white">{busy ? "Saving…" : "Save"}</Text>
            </Pressable>
          </View>
          {race ? (
            <Pressable disabled={busy} accessibilityRole="button" onPress={() => void run(null)} className="mt-3 h-11 items-center justify-center">
              <Text className="text-sm font-semibold text-danger">Remove race</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </BottomSheet>
    </>
  );
}
