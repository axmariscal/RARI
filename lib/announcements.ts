import { listNames } from "@/lib/board";
import { addDays, fromISODate, toISODate } from "@/lib/mileage";
import type { Announcement, AnnouncementCategory } from "@/types";

export const announcementCategories: { value: AnnouncementCategory; label: string }[] = [
  { value: "general", label: "General" },
  { value: "practice", label: "Practice" },
  { value: "race", label: "Race" },
  { value: "meeting", label: "Meeting" },
  { value: "meetup", label: "Meet-up" }
];

export function getCategoryLabel(category: AnnouncementCategory): string {
  return announcementCategories.find((item) => item.value === category)?.label ?? "General";
}

export function formatEventTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** "Sat, Dec 26 · 7:30 AM · Riverside Park", or an empty string. */
export function formatEvent(announcement: Pick<Announcement, "event_date" | "event_time" | "location">): string {
  return [
    announcement.event_date
      ? fromISODate(announcement.event_date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
      : null,
    announcement.event_time ? formatEventTime(announcement.event_time) : null,
    announcement.location || null
  ].filter(Boolean).join(" · ");
}

export function formatPosted(announcement: Announcement): string {
  const edited = announcement.updated_at !== announcement.created_at;
  const date = new Date(edited ? announcement.updated_at : announcement.created_at);
  const day = toISODate(date);
  const today = toISODate(new Date());
  const label = day === today
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : day === addDays(today, -1)
      ? "yesterday"
      : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${edited ? "Updated" : "Sent"} ${label}`;
}

/** Past events, and undated messages after two weeks, no longer ask for attention. */
export function isCurrent(announcement: Announcement, today: string): boolean {
  if (announcement.event_date) return announcement.event_date >= today;
  return toISODate(new Date(announcement.updated_at)) >= addDays(today, -14);
}

/** Current pinned messages first, then the most recently sent or updated. */
export function sortAnnouncements(announcements: Announcement[], today: string): Announcement[] {
  const rank = (item: Announcement) => (item.pinned && isCurrent(item, today) ? 1 : 0);
  return [...announcements].sort((a, b) => rank(b) - rank(a) || b.updated_at.localeCompare(a.updated_at));
}

/** Today's and later events, soonest first. Ones without a time come first on their day. */
export function getUpcomingEvents(announcements: Announcement[], today: string): Announcement[] {
  const when = (item: Announcement) => `${item.event_date} ${item.event_time ?? ""}`;
  return announcements.filter((item) => item.event_date !== null && item.event_date >= today).sort((a, b) => when(a).localeCompare(when(b)));
}

/** Events that are over, most recent first. */
export function getPastEvents(announcements: Announcement[], today: string): Announcement[] {
  return announcements.filter((item) => item.event_date !== null && item.event_date < today).sort((a, b) => b.event_date!.localeCompare(a.event_date!));
}

/** "3 going · 1 can't · waiting on Sam", for the coach. Athletes who can't see the event aren't waited on. */
export function describeAnswers({ answers }: Pick<Announcement, "answers">, athletes: { id: string; name: string }[]): string {
  if (!athletes.length) return "No connected athletes yet";
  const going = athletes.filter(({ id }) => answers[id] === true).length;
  const cannot = athletes.filter(({ id }) => answers[id] === false).length;
  const waiting = athletes.filter(({ id }) => answers[id] === undefined);
  return [
    going ? `${going} going` : null,
    cannot ? `${cannot} can’t` : null,
    waiting.length === athletes.length ? "No answers yet" : waiting.length ? `waiting on ${listNames(waiting.map(({ name }) => name))}` : null
  ].filter(Boolean).join(" · ");
}

/** Turns "7", "7:30" or "0730" plus AM/PM into HH:MM, or null when it isn't a time. */
export function parseClock(value: string, period: "AM" | "PM"): string | null {
  const match = /^(\d{1,2})(?::?(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  const hours24 = (hours % 12) + (period === "PM" ? 12 : 0);
  return `${String(hours24).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
