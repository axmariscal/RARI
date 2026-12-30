import { useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { CardButton, CardLink, CardScroll, CardText, CardTitle, isLong } from "@/components/cards/CardParts";
import { RouteMap } from "@/components/cards/RouteMap";
import { CardStack, type StackCard } from "@/components/cards/CardStack";
import type { SwipeActions } from "@/components/cards/SwipeToReply";
import { TONES, type CardTone } from "@/components/cards/tones";
import { NoteModal } from "@/components/athlete/NoteModal";
import { AddAthleteModal } from "@/components/roster/AddAthleteModal";
import { CoachTodo } from "@/components/roster/CoachTodo";
import { ReleaseCard } from "@/components/roster/ReleaseCard";
import { usePutOff } from "@/components/roster/usePutOff";
import { useRoster, type RosterEntry } from "@/components/roster/useRoster";
import { RunFacts } from "@/components/schedule/RunFacts";
import { CaughtUpMark } from "@/components/ui/CaughtUpMark";
import { EventCount } from "@/components/messages/EventList";
import { ComingUp, TodayEvents } from "@/components/messages/HomeEvents";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { describeAnswers, getUpcomingEvents } from "@/lib/announcements";
import { useAppData } from "@/lib/AppContext";
import { useMessages } from "@/lib/MessagesContext";
import { getTodayProgress, listNames } from "@/lib/board";
import { getCoachCards, getPutOffKey, type CoachCard } from "@/lib/coachCards";
import { getErrorMessage } from "@/lib/errors";
import { celebrate, tick } from "@/lib/haptics";
import { formatMiles, fromISODate, getMonday, toISODate } from "@/lib/mileage";
import { AWAY_REPLIES, getReplies } from "@/lib/replies";
import { getRunFacts, PLACE_LABELS } from "@/lib/runFacts";
import { getReportLabel } from "@/lib/roster";
import { useTeam } from "@/lib/TeamContext";
import type { Announcement, ReplyMood, Workout } from "@/types";
import { getCompletedMiles, getEffortLabel, getWorkoutTitle } from "@/lib/workout";

interface Choice {
  label: string;
  onPress: () => void;
}

/** Every card is plum. Only the label of someone who may need care is orange. */
const tone: CardTone = "plum";
const CARD_HEIGHT = 376;
const MAP_HEIGHT = 100;
/** Less than the map itself, because it also uses room that other cards leave empty. */
const ROOM_FOR_MAP = 56;

interface CardContent {
  label: string;
  value?: string;
  /** Someone may need care. */
  alert?: boolean;
  title: string;
  text?: string;
  /** The run whose measurements to show. */
  facts?: Workout;
  /** The swipe replies again, for clicking on a computer. */
  quick: Choice[];
  choices: Choice[];
  /** The way out without answering. */
  leave: Choice;
  more: Choice;
  swipe: SwipeActions;
}

/** Something sent to an athlete, kept so it can be taken back. */
interface Sent {
  key: string;
  name: string;
  /** What it answers, to look at while writing. */
  about: string;
  reply: string;
  send: (reply: string) => Promise<void>;
}

function getFirstName(entry: RosterEntry): string {
  return entry.athlete.name.split(/\s+/)[0];
}

/** What needs the coach, one card at a time. Answering a card sends it away and brings up the next. */
export function CoachHome() {
  const { error, createAthlete, refresh, replyToRun } = useAppData();
  const { error: teamError, refresh: refreshTeam, settings, acknowledgeReport, replyToReport, setWeekExcused } = useTeam();
  const { width } = useWindowDimensions();
  // On a computer people click as much as they swipe, so every reply gets a button.
  const showsAllReplies = Platform.OS === "web" && width >= 640;
  const { announcements, refresh: refreshMessages } = useMessages();
  const roster = useRoster();
  const today = toISODate(new Date());
  const [putOffKeys, putOff, bringBack] = usePutOff(today);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [addVisible, setAddVisible] = useState(false);
  // Swiped cards leave at once. They come back if the reply doesn't go through.
  const [gone, setGone] = useState<string[]>([]);
  const [sent, setSent] = useState<Sent | null>(null);
  const [writing, setWriting] = useState<Omit<Sent, "reply"> | null>(null);

  const openAthlete = (id: string, date?: string) => router.push({ pathname: "/coach/home/athlete/[id]", params: date ? { id, date } : { id } });

  const answer = async (action: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    setProblem(null);
    try {
      await action();
      celebrate();
      setChosen(null);
    } catch (caught) {
      setProblem(getErrorMessage(caught, "That wasn’t sent. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const deliver = async (message: Sent) => {
    setGone((current) => [...current, message.key]);
    setChosen(null);
    setProblem(null);
    try {
      await message.send(message.reply);
      setSent(message);
    } finally {
      setGone((current) => current.filter((key) => key !== message.key));
    }
  };
  const swipeReply = (message: Sent) => {
    celebrate();
    deliver(message).catch((caught: unknown) => {
      setChosen(message.key);
      setProblem(getErrorMessage(caught, `Your reply to ${message.name} wasn’t sent. Try again.`));
    });
  };
  const takeBack = (message: Sent) => {
    tick();
    setSent(null);
    message.send("").then(() => setChosen(message.key), (caught: unknown) => {
      setSent(message);
      setProblem(getErrorMessage(caught, "That couldn’t be taken back. Try again."));
    });
  };

  const all = getCoachCards(roster, today, putOffKeys).filter((card) => !gone.includes(card.key));
  // Cards left for later go to the back, in the order they were left.
  const cards = [...all.filter((card) => !skipped.includes(card.key)), ...skipped.flatMap((key) => all.find((card) => card.key === key) ?? [])];

  const later = (card: CoachCard<RosterEntry>): Choice => ({
    label: "Later",
    onPress: () => {
      tick();
      setSkipped((current) => [...current.filter((key) => key !== card.key), card.key]);
      setChosen(null);
    }
  });
  const notToday = (card: CoachCard<RosterEntry>): Choice => ({
    label: "Not today",
    onPress: () => {
      tick();
      putOff(getPutOffKey(card, today));
      setChosen(null);
    }
  });

  const repliesFor = (mood: ReplyMood) => getReplies(mood, settings.quick_replies);
  /** Every card answers the same way: right for one of three replies, left to write. */
  const getAnswers = (message: Omit<Sent, "reply">, replies: string[]) => {
    const onReply = (reply: string) => swipeReply({ ...message, reply });
    const write = () => setWriting(message);
    const swipe: SwipeActions = { replies, onReply, onMessage: write, isWriting: writing?.key === message.key };
    return { swipe, more: { label: "Message", onPress: write }, quick: replies.map((reply) => ({ label: reply, onPress: () => onReply(reply) })) };
  };

  const describe = (card: CoachCard<RosterEntry>): CardContent => {
    const { entry } = card;
    const { id } = entry.athlete;
    const firstName = getFirstName(entry);
    if (card.kind === "report") {
      const { report } = card;
      const about = report.note ? `“${report.note}”` : `${firstName} is ${getReportLabel(report.kind).toLocaleLowerCase()}`;
      const message = { key: card.key, name: firstName, about, send: (text: string) => replyToReport(report.id, text) };
      return {
        label: firstName,
        alert: true,
        value: getReportLabel(report.kind),
        title: about,
        text: `Since ${new Date(report.created_at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}`,
        choices: [
          {
            label: "Excuse this week",
            onPress: () => void answer(async () => {
              await setWeekExcused(id, getMonday(today), true);
              await acknowledgeReport(report.id);
            })
          },
          { label: "I’ve seen this", onPress: () => void answer(() => acknowledgeReport(report.id)) }
        ],
        leave: later(card),
        // Caring words only: nobody hurt is told "Nice work".
        ...getAnswers(message, report.kind === "away" ? AWAY_REPLIES : repliesFor("concern"))
      };
    }
    if (card.kind === "missed") {
      const about = `${card.dates.length} runs not logged`;
      const latest = entry.workouts.find((workout) => workout.date === [...card.dates].sort().pop());
      const putOffKey = getPutOffKey(card, today);
      const message = {
        key: card.key,
        name: firstName,
        about,
        // Goes with the latest missed run. The runs stay unlogged, so the card waits until tomorrow.
        send: async (text: string) => {
          if (!latest) return;
          await replyToRun(latest.id, text);
          (text ? putOff : bringBack)(putOffKey);
        }
      };
      return {
        label: firstName,
        value: `${card.dates.length} missed`,
        title: about,
        text: "In the last seven days.",
        choices: [
          { label: `See ${firstName}’s week`, onPress: () => openAthlete(id) },
          {
            label: "Excuse these runs",
            onPress: () => void answer(async () => {
              // The last seven days can reach into last week.
              for (const week of new Set(card.dates.map(getMonday))) await setWeekExcused(id, week, true);
            })
          }
        ],
        leave: notToday(card),
        ...getAnswers(message, repliesFor("missed"))
      };
    }

    const { workout, mood, highlight } = card;
    const day = workout.date === today ? "Today" : fromISODate(workout.date).toLocaleDateString(undefined, { weekday: "long" });
    const run = `${getWorkoutTitle(workout)}, ${formatMiles(getCompletedMiles(workout))} mi`;
    const felt = workout.effort ? `Felt ${getEffortLabel(workout.effort).toLocaleLowerCase()}` : null;
    const about = workout.athlete_note ? `“${workout.athlete_note}”` : run;
    const message = { key: card.key, name: firstName, about, send: (text: string) => replyToRun(workout.id, text) };
    const answers = getAnswers(message, repliesFor(mood));
    return {
      label: firstName,
      alert: mood === "concern",
      value: mood === "concern" ? "Check in" : day,
      title: about,
      facts: workout,
      // The measurements already say how far it was.
      text: [mood === "concern" ? day : null, workout.athlete_note && getRunFacts(workout).length < 2 ? run : null, felt, workout.place ? PLACE_LABELS[workout.place] : null, mood === "concern" ? null : highlight].filter(Boolean).join(" · ") || undefined,
      choices: showsAllReplies ? [] : [answers.quick[1]],
      leave: later(card),
      ...answers
    };
  };

  const stack: StackCard[] = cards.map((card) => {
    const { label, value, alert, title, text, facts, quick, choices, leave, more, swipe } = describe(card);
    return {
      key: card.key,
      tone,
      label,
      value,
      alert,
      swipe,
      back: isLong(title) ? <CardScroll tone={tone}>{title}</CardScroll> : undefined,
      front: (flip) => (
        <>
          {facts?.route ? <View style={{ height: MAP_HEIGHT }} className="mb-1"><RouteMap route={facts.route} /></View> : null}
          <CardTitle tone={tone} lines={isLong(title) || facts?.route ? 2 : 3}>{title}</CardTitle>
          {isLong(title) ? <CardLink tone={tone} label="Read it all" onPress={flip} /> : text ? <CardText tone={tone} lines={2}>{text}</CardText> : null}
          {facts ? <View className="mt-4"><RunFacts workout={facts} ink={TONES[tone].ink} /></View> : null}
          <View className="-mb-3 mt-auto gap-2">
            {(showsAllReplies ? [quick, choices] : choices.map((choice) => [choice])).filter((row) => row.length).map((row, index) => (
              <View key={index} className="flex-row gap-2">
                {row.map((choice, position) => <View key={position} className="flex-1"><CardButton tone={tone} label={choice.label} disabled={saving} onPress={choice.onPress} /></View>)}
              </View>
            ))}
            <View className="flex-row">
              <View className="flex-1"><CardButton quiet tone={tone} label={more.label} disabled={saving} onPress={more.onPress} /></View>
              <View className="flex-1"><CardButton quiet tone={tone} label={leave.label} disabled={saving} onPress={leave.onPress} /></View>
            </View>
          </View>
        </>
      )
    };
  });

  // Every card is as tall as the tallest, so the page doesn't jump between them.
  const hasMap = cards.some((card) => card.kind === "run" && card.workout.route);
  const cardHeight = CARD_HEIGHT + (hasMap ? ROOM_FOR_MAP : 0);
  const openCard = stack.find((card) => card.key === chosen) ?? stack[0];

  const progress = getTodayProgress(roster.map((entry) => ({ name: entry.athlete.name, workouts: entry.workouts })), today);
  const hasRun = progress.total ? `${progress.done} of ${progress.total} have run today` : "No runs today";
  const events = getUpcomingEvents(announcements, today);
  const connected = roster.filter((entry) => entry.connected).map((entry) => entry.athlete);
  const countAnswers = (event: Announcement) => describeAnswers(event, connected);
  const openMessages = () => router.push("/coach/messages");
  const title = !roster.length ? "Welcome" : stack.length ? `${stack.length} to answer` : "All caught up";

  return (
    <>
      <Screen
        logo
        title={title}
        subtitle={roster.length ? hasRun : undefined}
        onRefresh={refresh ? async () => { await Promise.all([refresh(), refreshTeam(), refreshMessages()]); } : undefined}
      >
        <ErrorNotice message={problem ?? error ?? teamError} />
        <TodayEvents events={events} today={today} onOpen={openMessages} describe={countAnswers} />
        {!roster.length ? (
          <View className="items-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12">
            <Text className="text-lg font-bold text-ink">Your roster starts here</Text>
            <Text className="mb-5 mt-2 max-w-sm text-center text-sm leading-5 text-muted">Add your first athlete, then plan their week and invite them to connect.</Text>
            <PrimaryButton label="Add your first athlete" onPress={() => setAddVisible(true)} />
          </View>
        ) : stack.length ? (
          <>
            <CardStack cards={stack} openKey={openCard.key} onOpen={setChosen} edges={false} cardHeight={cardHeight} />
            {sent ? null : <Text className="mt-3 text-center text-sm text-muted">Swipe right to reply, left to message</Text>}
          </>
        ) : (
          <View className="items-center rounded-[28px] border border-line bg-surface px-6 py-10">
            <CaughtUpMark />
            <Text className="mt-4 text-center text-xl font-bold text-ink">Nothing needs you right now</Text>
            <Text className="mt-1 text-center text-base leading-6 text-muted">{progress.waiting.length ? `${listNames(progress.waiting)} still to run.` : "Enjoy your day."}</Text>
          </View>
        )}
        {sent ? (
          <View className="mt-3 min-h-11 flex-row items-center justify-center gap-1">
            <Text numberOfLines={1} accessibilityLiveRegion="polite" className="shrink text-sm text-muted">To {sent.name}: “{sent.reply}”</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Take back your reply to ${sent.name}`} onPress={() => takeBack(sent)} className="h-11 justify-center px-3">
              <Text className="text-sm font-bold text-accent">Undo</Text>
            </Pressable>
          </View>
        ) : null}
        {roster.length ? (
          <>
            <CoachTodo entries={roster} today={today} onOpen={openAthlete} />
            <ReleaseCard entries={roster} />
            <ComingUp events={events} today={today} limit={1} onOpen={openMessages} renderAnswer={(event) => <EventCount>{countAnswers(event)}</EventCount>} />
          </>
        ) : null}
      </Screen>
      <NoteModal
        visible={writing !== null}
        note=""
        required
        title={`Message ${writing?.name ?? ""}`}
        about={writing?.about}
        placeholder="e.g. How is it feeling now?"
        onClose={() => setWriting(null)}
        onSave={async (text) => {
          if (writing) await deliver({ ...writing, reply: text });
          celebrate();
        }}
      />
      <AddAthleteModal visible={addVisible} onClose={() => setAddVisible(false)} onSave={createAthlete} />
    </>
  );
}
