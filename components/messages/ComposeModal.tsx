import { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { DateGrid } from "@/components/messages/DateGrid";
import { announcementCategories, formatEvent, parseClock } from "@/lib/announcements";
import { useTheme } from "@/theme";
import type { Announcement, AnnouncementCategory, AnnouncementDraft } from "@/types";
import { getErrorMessage } from "@/lib/errors";

interface Props {
  visible: boolean;
  /** Set when editing. */
  announcement?: Announcement;
  athleteCount: number;
  reachableCount: number;
  onClose: () => void;
  onSave: (draft: AnnouncementDraft, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const inputClass = "rounded-2xl border border-line-strong bg-panel px-4 text-[16px] text-ink";

function describeReach(reachable: number, total: number): string {
  if (total === 0) return "Add athletes to your roster to reach them here.";
  const missing = total - reachable;
  const reach = `Reaches ${reachable} of ${total} ${total === 1 ? "athlete" : "athletes"}.`;
  return missing > 0 ? `${reach} ${missing} ${missing === 1 ? "isn’t" : "aren’t"} connected yet.` : reach;
}

export function ComposeModal({ visible, announcement, athleteCount, reachableCount, onClose, onSave, onDelete }: Props) {
  const theme = useTheme();
  const [category, setCategory] = useState<AnnouncementCategory>("general");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [hasEvent, setHasEvent] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [clock, setClock] = useState("");
  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  const [location, setLocation] = useState("");
  const [pinned, setPinned] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const [hours, minutes] = announcement?.event_time?.split(":").map(Number) ?? [];
    setCategory(announcement?.category ?? "general");
    setTitle(announcement?.title ?? "");
    setBody(announcement?.body ?? "");
    setHasEvent(Boolean(announcement?.event_date || announcement?.location));
    setDate(announcement?.event_date ?? null);
    setClock(hours === undefined ? "" : `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}`);
    setPeriod(hours !== undefined && hours >= 12 ? "PM" : "AM");
    setLocation(announcement?.location ?? "");
    setPinned(announcement?.pinned ?? false);
    setConfirmDelete(false);
    setBusy(false);
    setError(null);
  }, [visible, announcement]);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught, fallback));
    } finally {
      setBusy(false);
    }
  };

  // Everything but general news usually has a date, so ask for it straight away.
  const chooseCategory = (next: AnnouncementCategory) => {
    setCategory(next);
    if (next !== "general") setHasEvent(true);
    else if (!date) setHasEvent(false);
  };

  const save = () => {
    if (!title.trim()) {
      setError("Add a title so athletes know what this is about.");
      return;
    }
    const eventTime = hasEvent && clock.trim() ? parseClock(clock, period) : null;
    if (hasEvent && clock.trim() && !eventTime) {
      setError("Enter a time such as 7:30.");
      return;
    }
    if (eventTime && !date) {
      setError("Choose a date to go with the time.");
      return;
    }
    void run(() => onSave({
      category,
      title: title.trim(),
      body: body.trim(),
      event_date: hasEvent ? date : null,
      event_time: eventTime,
      location: hasEvent ? location.trim() : "",
      // Events are listed by date instead.
      pinned: pinned && !(hasEvent && date)
    }, announcement?.id), "Your message wasn’t sent. Try again.");
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close message">
          <ScrollView keyboardShouldPersistTaps="handled" className="grow-0 rounded-t-[32px]" contentContainerClassName="px-6 pb-4 pt-6 md:px-8">
            <Text accessibilityRole="header" className="text-2xl font-bold text-ink">{announcement ? "Edit message" : "Message your team"}</Text>
            <Text className="mt-1 text-sm leading-5 text-muted">
              {announcement ? "If you change the details, everyone is asked to answer again." : describeReach(reachableCount, athleteCount)}
            </Text>

            <View className="mt-5 flex-row flex-wrap gap-2">
              {announcementCategories.map((item) => {
                const selected = item.value === category;
                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => chooseCategory(item.value)}
                    className={`h-11 items-center justify-center rounded-full border px-4 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
                  >
                    <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Title</Text>
            <TextInput value={title} onChangeText={setTitle} maxLength={120} placeholder="e.g. Practice moved to Riverside Park" placeholderTextColor={theme.muted} accessibilityLabel="Title" className={`min-h-14 ${inputClass}`} />
            <Text className="mb-2 mt-5 text-sm font-semibold text-ink">Message (optional)</Text>
            <TextInput value={body} onChangeText={setBody} maxLength={2000} multiline textAlignVertical="top" placeholder="e.g. What to bring, where to park, who to call" placeholderTextColor={theme.muted} accessibilityLabel="Message" className={`min-h-[96px] py-3 leading-6 ${inputClass}`} />

            <View className="mt-5 min-h-11 flex-row items-center justify-between">
              <Text className="text-base font-semibold text-ink">Date, time and place</Text>
              <Switch value={hasEvent} onValueChange={setHasEvent} accessibilityLabel="Add date, time and place" trackColor={{ true: theme.primary, false: theme.track }} thumbColor="#FFFFFF" />
            </View>
            {hasEvent ? (
              <View className="mt-2 gap-3">
                <DateGrid value={date} onChange={setDate} />
                <View className="flex-row gap-2">
                  <TextInput value={clock} onChangeText={setClock} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="Time, e.g. 7:30" placeholderTextColor={theme.muted} accessibilityLabel="Time" className={`min-h-14 flex-1 ${inputClass}`} />
                  {(["AM", "PM"] as const).map((item) => {
                    const selected = item === period;
                    return (
                      <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setPeriod(item)} className={`h-14 w-16 items-center justify-center rounded-2xl border ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}>
                        <Text className={`font-semibold ${selected ? "text-accent" : "text-ink"}`}>{item}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput value={location} onChangeText={setLocation} maxLength={200} placeholder="Place" placeholderTextColor={theme.muted} accessibilityLabel="Place" className={`min-h-14 ${inputClass}`} />
                {date ? <Text className="text-sm font-semibold text-muted">{formatEvent({ event_date: date, event_time: parseClock(clock, period), location: location.trim() })}</Text> : null}
              </View>
            ) : null}

            {hasEvent && date ? (
              <Text className="mt-3 text-sm leading-5 text-muted">Athletes can answer “Going” or “Can’t make it”. It shows on Home that day.</Text>
            ) : <View className="mt-3 min-h-11 flex-row items-center justify-between">
              <Text className="text-base font-semibold text-ink">Pin to the top</Text>
              <Switch value={pinned} onValueChange={setPinned} accessibilityLabel="Pin to the top" trackColor={{ true: theme.primary, false: theme.track }} thumbColor="#FFFFFF" />
            </View>}

            {announcement && !confirmDelete ? (
              <Pressable disabled={busy} accessibilityRole="button" onPress={() => setConfirmDelete(true)} className="mt-3 h-11 justify-center self-start">
                <Text className="text-sm font-semibold text-danger">Delete message</Text>
              </Pressable>
            ) : null}
            {announcement && confirmDelete ? (
              <View className="mt-4 rounded-2xl border border-line-strong bg-panel p-4">
                <Text className="text-sm font-semibold leading-5 text-ink">Delete this message for everyone? This can’t be undone.</Text>
                <View className="mt-3 flex-row gap-2">
                  <Pressable disabled={busy} accessibilityRole="button" onPress={() => setConfirmDelete(false)} className="h-11 flex-1 items-center justify-center rounded-full border border-line-strong bg-surface">
                    <Text className="text-sm font-semibold text-ink">Keep it</Text>
                  </Pressable>
                  <Pressable disabled={busy} accessibilityRole="button" onPress={() => void run(() => onDelete(announcement.id), "The message wasn’t deleted. Try again.")} className="h-11 flex-1 items-center justify-center rounded-full bg-danger-fill">
                    <Text className="text-sm font-semibold text-white">Delete</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View className="border-t border-line px-6 pb-8 pt-4 md:px-8">
            {error ? <Text accessibilityRole="alert" className="mb-3 text-sm text-danger">{error}</Text> : null}
            <View className="flex-row gap-3">
              <Pressable disabled={busy} accessibilityRole="button" onPress={onClose} className="h-12 flex-1 items-center justify-center rounded-full border border-line-strong">
                <Text className="font-semibold text-ink">Cancel</Text>
              </Pressable>
              <Pressable disabled={busy || confirmDelete} accessibilityRole="button" onPress={save} className={`h-12 flex-1 items-center justify-center rounded-full ${busy || confirmDelete ? "bg-disabled" : "bg-primary"}`}>
                <Text className="font-semibold text-white">{busy ? "Saving…" : announcement ? "Save changes" : "Send to team"}</Text>
              </Pressable>
            </View>
          </View>
    </BottomSheet>
  );
}
