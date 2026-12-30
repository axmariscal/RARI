import type { DayKind } from "@/lib/calendar";

export type CardTone = "rose" | "plum" | "warm" | "cool" | "paper";

/** Pale enough that dark text always reads easily on top. */
export const TONES: Record<CardTone, { box: string; ink: string }> = {
  rose: { box: "border-rose-ink/20 bg-rose", ink: "text-rose-ink" },
  plum: { box: "border-plum-ink/20 bg-plum", ink: "text-plum-ink" },
  warm: { box: "border-warm-ink/20 bg-warm", ink: "text-warm-ink" },
  cool: { box: "border-cool-ink/20 bg-cool", ink: "text-cool-ink" },
  paper: { box: "border-line-strong bg-surface", ink: "text-ink" }
};

export const KIND_TONES: Record<DayKind, CardTone> = {
  easy: "rose",
  workout: "plum",
  long: "warm",
  cross: "cool",
  rest: "cool",
  hidden: "paper"
};
