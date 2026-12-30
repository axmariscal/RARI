import type { ReactNode } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { TONES, type CardTone } from "@/components/cards/tones";

const MAX_SCALE = 1.5;

interface TextProps {
  tone: CardTone;
  children: ReactNode;
}

/** Large for a few words, smaller for a sentence, so it never reaches the buttons. */
export function CardTitle({ tone, lines = 2, children }: { tone: CardTone; lines?: number; children: string }) {
  const size = children.length > 44 ? "text-2xl leading-[30px]" : "text-[32px] leading-[38px]";
  return <Text accessibilityRole="header" numberOfLines={lines} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={MAX_SCALE} className={`mt-2 font-bold tracking-tight ${size} ${TONES[tone].ink}`}>{children}</Text>;
}

export function CardText({ tone, large = false, lines = 3, children }: TextProps & { large?: boolean; lines?: number }) {
  return <Text numberOfLines={lines} maxFontSizeMultiplier={MAX_SCALE} className={`mt-1.5 ${large ? "text-xl leading-7" : "text-base leading-6"} ${TONES[tone].ink}`}>{children}</Text>;
}

/** Longer than this and a card can only show the start. */
export function isLong(text: string): boolean {
  return text.length > 90 || text.includes("\n");
}

/** Turns a card over to read the rest. */
export function CardLink({ tone, label, onPress }: { tone: CardTone; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="h-11 justify-center self-start active:opacity-70">
      <Text maxFontSizeMultiplier={MAX_SCALE} className={`text-base font-bold ${TONES[tone].ink}`}>{label}</Text>
    </Pressable>
  );
}

/** The back of a card, for text of any length. */
export function CardScroll({ tone, children }: { tone: CardTone; children: string }) {
  return (
    <ScrollView className="flex-1" nestedScrollEnabled showsVerticalScrollIndicator={false}>
      <CardText tone={tone} large lines={0}>{children}</CardText>
    </ScrollView>
  );
}

interface ButtonProps {
  tone: CardTone;
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Plain text, for the least important choice. */
  quiet?: boolean;
  onPress: () => void;
}

export function CardButton({ tone, label, accessibilityLabel, disabled = false, quiet = false, onPress }: ButtonProps) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      onPress={onPress}
      className={`h-12 items-center justify-center rounded-full px-3 active:opacity-70 ${quiet ? "" : tone === "paper" ? "bg-control" : "bg-surface"} ${disabled ? "opacity-60" : ""}`}
    >
      <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} className={`text-base font-bold ${TONES[tone].ink}`}>{label}</Text>
    </Pressable>
  );
}
