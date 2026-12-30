import { addDays } from "@/lib/mileage";
import type { RosterStatus, Win } from "@/lib/roster";
import { getReplyMood } from "@/lib/replies";
import type { AthleteReport, ReplyMood, Workout } from "@/types";

/** Runs older than this only ask for a reply if the athlete wrote something or it felt too hard. */
const FRESH_DAYS = 2;
const WEEK = 7;

/** The parts of a roster entry the cards need. */
export interface CardEntry {
  athlete: { id: string; name: string };
  connected: boolean;
  workouts: Workout[];
  report?: AthleteReport;
  status: RosterStatus;
  win: Win | null;
}

export type CoachCard<Entry extends CardEntry = CardEntry> = { key: string } & (
  | { kind: "report"; entry: Entry; report: AthleteReport }
  | { kind: "missed"; entry: Entry; dates: string[] }
  /** A finished run to reply to. The highlight is something worth praising about it. */
  | { kind: "run"; entry: Entry; workout: Workout; mood: ReplyMood; highlight: string | null }
);

/** Newest runs come first. Other cards keep their order. */
function getDate(card: CoachCard): string {
  return card.kind === "run" ? card.workout.date : "";
}

/** Cards that stay until something changes can be put off until tomorrow. */
export function getPutOffKey(card: CoachCard, today: string): string {
  return `${today}:${card.key}`;
}

/**
 * What a coach should answer: reports first, then finished runs with the worrying ones on top,
 * then missed runs. Planning isn't here: it waits in the to-do list underneath.
 * `putOff` holds the keys of cards the coach set aside today.
 */
export function getCoachCards<Entry extends CardEntry>(entries: Entry[], today: string, putOff: string[]): CoachCard<Entry>[] {
  const cards: { priority: number; card: CoachCard<Entry> }[] = [];
  const add = (priority: number, card: CoachCard<Entry>) => cards.push({ priority, card });

  entries.forEach((entry) => {
    const { athlete, status, report } = entry;
    if (status.kind === "report" && report) add(status.priority, { key: `report:${report.id}`, kind: "report", entry, report });
    if (status.kind === "missed") add(110, { key: `missed:${athlete.id}`, kind: "missed", entry, dates: status.missedDates ?? [] });
    // One card at a time for someone who is hurt: their runs wait until the report is answered.
    if (status.kind === "report") return;
    entry.workouts.forEach((workout) => {
      if (!workout.completed_at || workout.coach_reply || workout.date > today || workout.date < addDays(today, -WEEK)) return;
      if (workout.date < addDays(today, -FRESH_DAYS) && !workout.athlete_note && getReplyMood(workout) !== "concern") return;
      const mood = getReplyMood(workout, report !== undefined);
      const highlight = entry.win?.workout?.id === workout.id ? entry.win.label : null;
      // Judged by the run alone: answering an injury mustn't push that athlete's runs in front of the next athlete.
      add(getReplyMood(workout) === "concern" ? 150 : workout.athlete_note ? 140 : 130, { key: `run:${workout.id}`, kind: "run", entry, workout, mood, highlight });
    });
  });

  return cards
    .filter(({ card }) => !putOff.includes(getPutOffKey(card, today)))
    .sort((a, b) => b.priority - a.priority || getDate(b.card).localeCompare(getDate(a.card)))
    .map(({ card }) => card);
}
