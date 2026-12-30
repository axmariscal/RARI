import { getRunType } from "@/lib/workout";
import type { QuickReplies, ReplyMood, Workout } from "@/types";

/** In the order they fan out: swipe up, straight across, and down. */
export const DEFAULT_REPLIES: QuickReplies = {
  good: ["Love to see it", "Nice work", "Smart and steady"],
  hard: ["Huge effort", "Nice work", "Now recover well"],
  concern: ["Thanks for telling me", "Take it easy tomorrow", "Rest up tonight"],
  missed: ["Everything okay?", "No stress, start fresh", "Want to change the plan?"]
};

/** For someone who is away rather than unwell. */
export const AWAY_REPLIES = ["Thanks for telling me", "Enjoy the break", "We’ll pick it up after"];

export const MOOD_LABELS: Record<ReplyMood, { title: string; detail: string }> = {
  good: { title: "A good run", detail: "It felt fine, or they didn’t say" },
  hard: { title: "A hard effort", detail: "A workout or long run that felt hard" },
  concern: { title: "Something’s off", detail: "They’re hurt or sick, or an easy run felt hard" },
  missed: { title: "Missed runs", detail: "Two or more in a week" }
};

const PAIN = /\b(hurts?|hurting|pain(s|ful)?|sore(ness)?|tight(ness)?|injur(y|ed)|ach(e|es|ing|y)|sick|ill|dizzy|limp(ing|ed)?|cramp(s|ed|ing)?|niggles?|twinges?)\b/i;

/** Which replies fit a run, so nobody gets "Nice work" for running through pain. */
export function getReplyMood(workout: Workout, hasReport = false): ReplyMood {
  const isEasy = getRunType(workout) === "easy";
  if (hasReport || PAIN.test(workout.athlete_note) || (isEasy && (workout.effort ?? 0) >= 4)) return "concern";
  return (workout.effort ?? 0) >= 4 ? "hard" : "good";
}

export function getReplies(mood: ReplyMood, own: QuickReplies | null): string[] {
  return DEFAULT_REPLIES[mood].map((reply, index) => own?.[mood]?.[index]?.trim() || reply);
}
