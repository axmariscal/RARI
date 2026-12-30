import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { RosterEntry } from "@/components/roster/useRoster";
import { getTodo } from "@/lib/coachTodo";
import { listNames } from "@/lib/board";
import { useTeam } from "@/lib/TeamContext";

interface Props {
  entries: RosterEntry[];
  today: string;
  onOpen: (athleteId: string, date?: string) => void;
}

function Row({ title, detail, action, first, onPress }: { title: string; detail: string; action?: string; first: boolean; onPress?: () => void }): ReactNode {
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} accessibilityLabel={`${title}. ${detail}${action ? `. ${action}` : ""}`} onPress={onPress} className={`min-h-16 flex-row items-center gap-3 py-3 active:opacity-70 ${first ? "" : "border-t border-line"}`}>
      <View className="min-w-0 flex-1">
        <Text className="text-base font-bold text-ink">{title}</Text>
        <Text numberOfLines={1} className="mt-0.5 text-sm text-muted">{detail}</Text>
      </View>
      {action ? <Text className="text-sm font-semibold text-accent">{action}</Text> : null}
    </Pressable>
  );
}

/** Planning and other jobs that wait for the coach rather than for an answer. Always in the same place. */
export function CoachTodo({ entries, today, onOpen }: Props) {
  const { settings } = useTeam();
  const { thisWeek, ahead, notConnected } = getTodo(entries, today, settings.planning_rhythm);
  const firstName = (entry: RosterEntry) => entry.athlete.name.split(/\s+/)[0];
  const names = (list: RosterEntry[]) => listNames(list.map((entry) => entry.athlete.name));
  const planned = entries.length - ahead.missing.length;

  return (
    <View className="mt-7">
      <Text accessibilityRole="header" className="mb-3 text-base font-bold text-ink">To do</Text>
      <View className="mb-3 rounded-3xl border border-line bg-surface px-5 py-1">
        {thisWeek.length ? <Row first title="Plan this week" detail={`${names(thisWeek)} ${thisWeek.length === 1 ? "has" : "have"} nothing yet`} action={`Plan ${firstName(thisWeek[0])}`} onPress={() => onOpen(thisWeek[0].athlete.id, today)} /> : null}
        {ahead.missing.length ? (
          <Row first={!thisWeek.length} title={`Plan next ${ahead.unit}`} detail={`${planned} of ${entries.length} planned`} action={`Plan ${firstName(ahead.missing[0])}`} onPress={() => onOpen(ahead.missing[0].athlete.id, ahead.start)} />
        ) : <Row first={!thisWeek.length} title={`Next ${ahead.unit} is planned`} detail="For everyone" />}
        {notConnected.length ? <Row first={false} title={notConnected.length === 1 ? `Invite ${firstName(notConnected[0])}` : `Invite ${notConnected.length} athletes`} detail={notConnected.length === 1 ? "They can’t see their plan yet" : `${names(notConnected)} can’t see their plans yet`} action="Invite" onPress={() => onOpen(notConnected[0].athlete.id)} /> : null}
      </View>
    </View>
  );
}
