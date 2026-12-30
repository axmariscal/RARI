import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import type { UpdateCompletion } from "@/components/athlete/AthleteDay";
import { NoteModal } from "@/components/athlete/NoteModal";
import type { SaveFeedback } from "@/components/athlete/RunFeedback";
import { CardButton, CardLink, CardScroll, CardText, CardTitle, isLong } from "@/components/cards/CardParts";
import { CardStack, type StackCard } from "@/components/cards/CardStack";
import { HoldButton } from "@/components/cards/HoldButton";
import { KIND_TONES, TONES, type CardTone } from "@/components/cards/tones";
import { EventAnswer, type AnswerEvent } from "@/components/messages/EventList";
import { ComingUp, TodayEvents } from "@/components/messages/HomeEvents";
import { useSchedule } from "@/components/schedule/useSchedule";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Screen } from "@/components/ui/Screen";
import { LogRunModal } from "@/components/workout/LogRunModal";
import { formatEvent } from "@/lib/announcements";
import { getDayKind } from "@/lib/calendar";
import { getErrorMessage } from "@/lib/errors";
import { celebrate } from "@/lib/haptics";
import { addDays, formatMiles, fromISODate, getWeekDates } from "@/lib/mileage";
import { describeCountdown, describeRestDay, getGreeting, getRaceBuild, getRunHighlight, getWeeksOnPlan } from "@/lib/progress";
import { getLockedDetail, getLockedTitle } from "@/lib/release";
import { getCoachNotes, getRunLine } from "@/lib/runCopy";
import { RunFacts } from "@/components/schedule/RunFacts";
import { getRunFacts } from "@/lib/runFacts";
import { EFFORT_LABELS, getCompletedMiles, getEffortLabel, getWorkoutTitle } from "@/lib/workout";
import type { Announcement, GoalRace, LockedWorkout, Workout } from "@/types";

/** Long enough to read "Sent to your coach" before tomorrow comes up. */
const SETTLE_MS = 2200;

interface Props {
  name?: string;
  workouts: Workout[];
  locked: LockedWorkout[];
  excusedWeeks: string[];
  race?: GoalRace;
  error: string | null;
  /** The newest team message the athlete hasn't confirmed. */
  message?: Announcement;
  onConfirmMessage: (id: string) => Promise<void>;
  /** Today's and later events, soonest first. */
  events: Announcement[];
  athleteId: string;
  onAnswerEvent: AnswerEvent;
  onSeeEvents: () => void;
  /** Shown under the cards. */
  footer?: ReactNode;
  onSeeProgress: () => void;
  onRefresh?: () => Promise<void>;
  onUpdateCompletion: UpdateCompletion;
  onSaveFeedback: SaveFeedback;
}

/** The newest thing the coach said about an earlier run in the last two days. */
function findNewReply(workouts: Workout[], today: string): Workout | undefined {
  const since = Date.now() - 2 * 86_400_000;
  return workouts
    .filter((workout) => workout.date !== today && workout.coach_reply && workout.coach_replied_at && Date.parse(workout.coach_replied_at) > since)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

function formatDay(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { weekday: "long" });
}

/** A day that has nothing to finish: rest, cross-training, open or not shared yet. */
function describeDay(workout: Workout | undefined, locked: LockedWorkout | undefined, milesThisWeek: number, emptyText: string): { tone: CardTone; value?: string; title: string; text: string } {
  if (!workout && locked) return { tone: "paper", title: getLockedTitle(locked), text: getLockedDetail(locked) };
  if (!workout) return { tone: "paper", title: "Nothing planned", text: emptyText };
  const tone = KIND_TONES[getDayKind(workout)];
  const text = getRunLine(workout);
  if (workout.activity_type === "rest") return { tone, title: "Rest day", text: text ?? describeRestDay(milesThisWeek) };
  if (workout.activity_type === "cross_training") return { tone, title: "Cross-training", text: text ?? "No running today." };
  return { tone, value: workout.planned_miles !== null ? `${formatMiles(workout.planned_miles)} mi` : undefined, title: getWorkoutTitle(workout), text: text ?? "" };
}

export function AthleteToday({ name, workouts, locked, excusedWeeks, race, error, message, onConfirmMessage, events, athleteId, onAnswerEvent, onSeeEvents, footer, onSeeProgress, onRefresh, onUpdateCompletion, onSaveFeedback }: Props) {
  const { today, longDate, workout, lockedDay, workoutByDate, completed, planned } = useSchedule(workouts, { locked });
  // Null follows the day: today's run first, then tomorrow once the run is done and rated.
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [writingNote, setWritingNote] = useState(false);
  const [editingLog, setEditingLog] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);

  const run = async (action: () => Promise<void>, fallback: string): Promise<boolean> => {
    setSaving(true);
    setProblem(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setProblem(getErrorMessage(caught, fallback));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const finish = async (target: Workout) => {
    if (saving) return;
    setJustFinished(true);
    const saved = await run(() => onUpdateCompletion(target.id, true, target.planned_miles), "Your run wasn’t saved. Check your connection and try again.");
    if (!saved) {
      setJustFinished(false);
      return;
    }
    celebrate();
    AccessibilityInfo.announceForAccessibility("Run complete");
  };

  const rate = async (target: Workout, effort: number) => {
    // Stay on this card long enough to see it was sent.
    setChosen("today");
    clearTimeout(settle.current);
    const saved = await run(() => onSaveFeedback(target.id, effort, target.athlete_note), "That wasn’t saved. Try again.");
    if (saved) settle.current = setTimeout(() => setChosen(null), SETTLE_MS);
  };

  const open = (key: string) => {
    clearTimeout(settle.current);
    setChosen(key);
  };

  const cards: StackCard[] = [];
  const done = Boolean(workout?.completed_at);

  if (workout?.completed_at) {
    const tone = KIND_TONES[getDayKind(workout)];
    const { ink } = TONES[tone];
    const miles = workout.actual_miles;
    const thisWeek = getWeekDates(today);
    const wholeWeekKnown = planned > 0 && !locked.some((item) => thisWeek.includes(item.date));
    const share = wholeWeekKnown ? completed / planned : 1;
    cards.push({
      key: "today",
      tone,
      label: "Today",
      value: "Done",
      front: () => (
        <>
          <View className="mt-1 flex-row items-center gap-4">
            <View accessible accessibilityLabel={`${formatMiles(completed)} miles this week`}>
              <ProgressRing share={share} from={justFinished ? (wholeWeekKnown ? (completed - getCompletedMiles(workout)) / planned : 0) : undefined} label={wholeWeekKnown ? formatMiles(completed) : "✓"} />
            </View>
            <View className="min-w-0 flex-1">
              <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.5} className={`text-2xl font-bold tracking-tight ${ink}`}>
                {miles !== null ? `${formatMiles(miles)} ${miles === 1 ? "mile" : "miles"}, done` : "Run complete"}
              </Text>
              <CardText tone={tone} lines={2}>{getRunHighlight(workout, workouts, locked.map((item) => item.date)) ?? `That’s ${formatMiles(completed)} this week`}</CardText>
            </View>
          </View>
          {workout.effort !== null && !workout.coach_reply ? <View className="mt-5"><RunFacts workout={workout} ink={ink} /></View> : null}
          {workout.effort === null ? (
            <View className="mt-auto">
              <Text maxFontSizeMultiplier={1.5} className={`text-base font-bold ${ink}`}>How did it feel?</Text>
              <View className="mt-2.5 flex-row gap-2">
                {EFFORT_LABELS.map((label, index) => (
                  <Pressable key={label} disabled={saving} accessibilityRole="button" accessibilityLabel={`${index + 1} of 5, ${label}`} onPress={() => void rate(workout, index + 1)} className="h-12 flex-1 items-center justify-center rounded-2xl bg-surface active:opacity-70">
                    <Text maxFontSizeMultiplier={1.5} className={`text-base font-bold ${ink}`}>{index + 1}</Text>
                  </Pressable>
                ))}
              </View>
              <View className="mt-1.5 flex-row justify-between">
                <Text maxFontSizeMultiplier={1.5} className={`text-sm ${ink}`}>Very easy</Text>
                <Text maxFontSizeMultiplier={1.5} className={`text-sm ${ink}`}>All out</Text>
              </View>
            </View>
          ) : (
            <View className="mt-auto">
              {workout.coach_reply ? (
                <View className="mb-3">
                  <Text maxFontSizeMultiplier={1.5} className={`text-sm font-bold ${ink}`}>Your coach</Text>
                  <CardText tone={tone} large lines={2}>{workout.coach_reply}</CardText>
                </View>
              ) : (
                <View className="mb-3"><CardText tone={tone} lines={2}>{workout.athlete_note ? `“${workout.athlete_note}”` : `Sent to your coach. Felt ${getEffortLabel(workout.effort).toLocaleLowerCase()}.`}</CardText></View>
              )}
              <View className="flex-row gap-2">
                <View className="flex-1"><CardButton tone={tone} label={workout.athlete_note ? "Edit note" : "Add a note"} onPress={() => { clearTimeout(settle.current); setWritingNote(true); }} /></View>
                <View className="flex-1"><CardButton tone={tone} label={getRunFacts(workout).length > 1 || workout.place ? "Edit details" : "Add details"} onPress={() => { clearTimeout(settle.current); setEditingLog(true); }} /></View>
              </View>
            </View>
          )}
        </>
      )
    });
  } else {
    const day = describeDay(workout, lockedDay, completed, "Ask your coach if you’re unsure what to do.");
    const notes = workout ? getCoachNotes(workout.notes) : "";
    const hasMore = isLong(notes);
    cards.push({
      key: "today",
      tone: day.tone,
      label: "Today",
      value: day.value,
      front: (flip) => (
        <>
          <CardTitle tone={day.tone}>{day.title}</CardTitle>
          {day.text ? <CardText tone={day.tone} large lines={workout?.activity_type === "run" ? 2 : 4}>{day.text}</CardText> : null}
          {hasMore ? <CardLink tone={day.tone} label="See the whole workout" onPress={flip} /> : null}
          {workout?.activity_type === "run" ? (
            <View className="mt-auto">
              <HoldButton label="Hold to finish" busy={saving} onHeld={() => void finish(workout)} />
              <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel={`Mark ${formatMiles(workout.planned_miles ?? 0)} miles complete`} onPress={() => void finish(workout)} className="-mb-3 h-11 items-center justify-center">
                <Text maxFontSizeMultiplier={1.5} className={`text-sm font-semibold underline ${TONES[day.tone].ink}`}>or just mark it done</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      ),
      back: hasMore ? <CardScroll tone={day.tone}>{notes}</CardScroll> : undefined
    });
  }

  const reply = findNewReply(workouts, today);
  if (message) {
    cards.push({
      key: `message:${message.id}`,
      tone: "paper",
      label: "Team message",
      value: "New",
      back: isLong(message.body) ? <CardScroll tone="paper">{message.body}</CardScroll> : undefined,
      front: (flip) => (
        <>
          <CardTitle tone="paper">{message.title}</CardTitle>
          {formatEvent(message) ? <CardText tone="paper" lines={2}>{formatEvent(message)}</CardText> : null}
          {message.body ? <CardText tone="paper" lines={isLong(message.body) ? 2 : 3}>{message.body}</CardText> : null}
          {isLong(message.body) ? <CardLink tone="paper" label="Read it all" onPress={flip} /> : null}
          <View className="mt-auto"><CardButton tone="paper" label={saving ? "Saving…" : "Got it"} disabled={saving} onPress={() => void run(() => onConfirmMessage(message.id), "That wasn’t saved. Try again.").then((saved) => { if (saved) setChosen(null); })} /></View>
        </>
      )
    });
  } else if (reply) {
    cards.push({
      key: `reply:${reply.id}`,
      tone: "paper",
      label: "Your coach",
      value: "New",
      back: isLong(reply.coach_reply) ? <CardScroll tone="paper">{reply.coach_reply}</CardScroll> : undefined,
      front: (flip) => (
        <>
          <CardTitle tone="paper" lines={4}>{reply.coach_reply}</CardTitle>
          {isLong(reply.coach_reply) ? <CardLink tone="paper" label="Read it all" onPress={flip} /> : null}
          <CardText tone="paper">About {formatDay(reply.date)}’s run</CardText>
        </>
      )
    });
  }

  const tomorrowDate = addDays(today, 1);
  const tomorrow = workoutByDate.get(tomorrowDate);
  const tomorrowLocked = locked.find((item) => item.date === tomorrowDate);
  if (tomorrow || tomorrowLocked) {
    const day = describeDay(tomorrow, tomorrowLocked, 0, "");
    cards.push({
      key: "tomorrow",
      tone: day.tone,
      label: "Tomorrow",
      value: day.value ?? day.title,
      front: () => (
        <>
          <CardTitle tone={day.tone}>{day.title}</CardTitle>
          {day.text ? <CardText tone={day.tone} large lines={5}>{day.text}</CardText> : null}
        </>
      )
    });
  }

  const thisWeek = getWeekDates(today);
  const weeksOnPlan = getWeeksOnPlan(workouts, excusedWeeks, today, locked.some((item) => thisWeek.includes(item.date)));
  const build = race ? getRaceBuild(workouts, race.race_date, today) : null;
  const countdown = race ? describeCountdown(today, race.race_date) : "";
  const onPlan = `${weeksOnPlan} ${weeksOnPlan === 1 ? "week" : "weeks"} on plan`;
  cards.push(race && build ? {
    key: "ahead",
    tone: "warm",
    label: race.name,
    value: countdown,
    front: () => (
      <>
        <CardTitle tone="warm">{/\d/.test(countdown) ? `${countdown} to go` : `Race day is ${countdown.toLocaleLowerCase()}`}</CardTitle>
        <CardText tone="warm" large>{fromISODate(race.race_date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</CardText>
        {weeksOnPlan > 0 ? <CardText tone="warm">{onPlan}</CardText> : null}
        <View className="mt-auto"><CardButton tone="warm" label="See your progress" onPress={onSeeProgress} /></View>
      </>
    )
  } : {
    key: "ahead",
    tone: "cool",
    label: "Your progress",
    value: weeksOnPlan > 0 ? `${weeksOnPlan} ${weeksOnPlan === 1 ? "week" : "weeks"}` : undefined,
    front: () => (
      <>
        <CardTitle tone="cool">{weeksOnPlan > 0 ? onPlan : "See how far you’ve come"}</CardTitle>
        <CardText tone="cool" large>Your miles, your longest run and your best week.</CardText>
        <View className="mt-auto"><CardButton tone="cool" label="See your progress" onPress={onSeeProgress} /></View>
      </>
    )
  });

  const isRated = done && workout?.effort !== null;
  const natural = isRated && (tomorrow || tomorrowLocked) ? "tomorrow" : "today";
  const openKey = chosen && cards.some((card) => card.key === chosen) ? chosen : natural;

  return (
    <>
      <Screen logo title={getGreeting(name, new Date().getHours(), done)} subtitle={longDate} onRefresh={onRefresh}>
        <ErrorNotice message={problem ?? error} />
        <TodayEvents events={events} today={today} onOpen={onSeeEvents} />
        <CardStack cards={cards} openKey={openKey} onOpen={open} />
        <ComingUp events={events} today={today} limit={2} onOpen={onSeeEvents} renderAnswer={(event) => <EventAnswer event={event} athleteId={athleteId} onAnswer={onAnswerEvent} />} />
        {footer}
      </Screen>
      {workout?.completed_at ? (
        <>
          <NoteModal visible={writingNote} note={workout.athlete_note} onClose={() => setWritingNote(false)} onSave={(note) => onSaveFeedback(workout.id, workout.effort, note)} />
          <LogRunModal visible={editingLog} workout={workout} onClose={() => setEditingLog(false)} onSave={async (isDone, miles, details) => {
            await onUpdateCompletion(workout.id, isDone, miles, details);
            if (isDone) return;
            setJustFinished(false);
            setChosen(null);
          }} />
        </>
      ) : null}
    </>
  );
}
