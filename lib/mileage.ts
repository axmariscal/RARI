import type { Workout } from "@/types";

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromISODate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(value: string, amount: number): string {
  const date = fromISODate(value);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

export function getMonday(value: string): string {
  const date = fromISODate(value);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return toISODate(date);
}

export function getWeekDates(value: string): string[] {
  const monday = getMonday(value);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function getMonthDates(value: string): (string | null)[] {
  const date = fromISODate(value);
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: mondayOffset }, () => null);

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(toISODate(new Date(year, month, day)));
  }

  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function sumMileage(workouts: Workout[]): number {
  return workouts.reduce((total, workout) => total + (Number(workout.planned_miles) || 0), 0);
}

export function mileageBetween(workouts: Workout[], start: string, end: string): number {
  return sumMileage(workouts.filter((workout) => workout.date >= start && workout.date <= end));
}

export function formatMiles(miles: number): string {
  return Number.isInteger(miles) ? String(miles) : miles.toFixed(1).replace(/\.0$/, "");
}

export function moveDate(value: string, amount: number): string {
  return addDays(value, amount);
}
