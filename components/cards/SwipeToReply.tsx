import { useEffect, useRef, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { TONES, type CardTone } from "@/components/cards/tones";
import { tick } from "@/lib/haptics";
import { useTheme } from "@/theme";

/** How far a card travels before letting go counts, unless it's flicked. */
const DISTANCE = 70;
const FLICK_SPEED = 600;
/** Steeper than this, in degrees, picks the upper or lower reply. */
const ANGLE = 16;
const TILT = 6;
/** Quick, because the next card is already waiting underneath. */
const LEAVE = { duration: 170, easing: Easing.in(Easing.quad) };
const SPRING = { damping: 17, stiffness: 220, mass: 0.8 };

const NONE = -1;
const MESSAGE = 3;

export interface SwipeActions {
  /** Upper, middle and lower. Leave empty for a card that shouldn't be praised. */
  replies: string[];
  onReply: (reply: string) => void;
  onMessage: () => void;
  /** True while the message is being written. The card comes back if it ends without sending. */
  isWriting: boolean;
}

interface Props {
  tone: CardTone;
  swipe?: SwipeActions;
  enabled: boolean;
  children: ReactNode;
}

/**
 * Swipe right to send one of three replies, chosen by the angle, or left to write one.
 * Always offer buttons that do the same: not everyone can swipe.
 */
export function SwipeToReply({ tone, swipe, enabled, children }: Props) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const choice = useSharedValue(NONE);
  // Read while the finger moves, so a card stops listening the moment it isn't on top.
  const live = useSharedValue(enabled);
  useEffect(() => {
    live.value = enabled;
  }, [enabled, live]);
  const isWriting = swipe?.isWriting ?? false;
  const wasWriting = useRef(isWriting);
  useEffect(() => {
    if (wasWriting.current && !isWriting) {
      x.value = withSpring(0, SPRING);
      y.value = withSpring(0, SPRING);
    }
    wasWriting.current = isWriting;
  }, [isWriting, x, y]);
  const canPraise = (swipe?.replies.length ?? 0) > 0;

  const send = (index: number) => {
    const reply = swipe?.replies[index];
    if (reply) swipe?.onReply(reply);
  };
  const message = () => swipe?.onMessage();

  const pan = usePanGesture({
    enabled: swipe !== undefined,
    // Mostly sideways movement swipes. Mostly up and down still scrolls the page.
    activeOffsetX: [-12, 12],
    failOffsetY: [-18, 18],
    onUpdate: (event) => {
      "worklet";
      if (!live.value) return;
      x.value = event.translationX > 0 && !canPraise ? event.translationX * 0.2 : event.translationX;
      y.value = event.translationY;
      let next = NONE;
      if (x.value > 12 && canPraise) {
        const angle = Math.atan2(y.value, x.value) * (180 / Math.PI);
        next = angle < -ANGLE ? 0 : angle > ANGLE ? 2 : 1;
      } else if (x.value < -DISTANCE) {
        next = MESSAGE;
      }
      if (next !== choice.value) {
        choice.value = next;
        if (next !== NONE) scheduleOnRN(tick);
      }
    },
    onDeactivate: (event) => {
      "worklet";
      if (!live.value) return;
      const goesRight = canPraise && (x.value > DISTANCE || (x.value > 25 && event.velocityX > FLICK_SPEED));
      const goesLeft = x.value < -DISTANCE || (x.value < -25 && event.velocityX < -FLICK_SPEED);
      if (goesRight && !event.canceled && choice.value >= 0 && choice.value < MESSAGE) {
        const picked = choice.value;
        y.value = withTiming(y.value * 2.5, LEAVE);
        x.value = withTiming(width * 1.3, LEAVE, (finished) => {
          if (finished) scheduleOnRN(send, picked);
        });
        return;
      }
      choice.value = NONE;
      if (goesLeft && !event.canceled) {
        x.value = withTiming(-width * 1.3, LEAVE, (finished) => {
          if (finished) scheduleOnRN(message);
        });
        return;
      }
      x.value = withSpring(0, SPRING);
      y.value = withSpring(0, SPRING);
    }
  });

  const moving = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${Math.max(-1, Math.min(1, x.value / 140)) * TILT}deg` }
    ]
  }));
  // Covers the card's own text, so only the choice is left to read.
  const cover = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(x.value) / 50) }));
  const praise = useAnimatedStyle(() => ({ opacity: x.value > 0 ? Math.min(1, x.value / 50) : 0 }));
  const write = useAnimatedStyle(() => ({ opacity: x.value < 0 ? Math.min(1, -x.value / 50) : 0 }));

  return (
    <GestureDetector gesture={pan} touchAction="pan-y" userSelect={swipe ? "none" : "auto"}>
      <Animated.View style={[styles.fill, moving]}>
        {children}
        {swipe ? (
          <Animated.View style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.View style={[styles.fill, cover]}><View className={`flex-1 rounded-[28px] border ${TONES[tone].box}`} /></Animated.View>
            {canPraise ? (
              <Animated.View style={[styles.fill, styles.praise, praise]}>
                {swipe.replies.map((reply, index) => <Option key={index} label={reply} index={index} choice={choice} />)}
              </Animated.View>
            ) : null}
            <Animated.View style={[styles.fill, styles.write, write]}>
              <Option label="Write a message" index={MESSAGE} choice={choice} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

function Option({ label, index, choice }: { label: string; index: number; choice: SharedValue<number> }) {
  const theme = useTheme();
  const { primary, surface, ink } = theme;
  const box = useAnimatedStyle(() => ({ backgroundColor: choice.value === index ? primary : surface, transform: [{ scale: withTiming(choice.value === index ? 1.06 : 1, { duration: 120 }) }] }));
  const text = useAnimatedStyle(() => ({ color: choice.value === index ? "#FFFFFF" : ink }));
  return (
    <Animated.View style={[styles.option, box]}>
      <Animated.Text numberOfLines={1} maxFontSizeMultiplier={1.5} style={[styles.optionText, text]}>{label}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: StyleSheet.absoluteFill,
  praise: { justifyContent: "center", alignItems: "flex-start", gap: 14, paddingHorizontal: 24 },
  write: { justifyContent: "center", alignItems: "flex-end", paddingHorizontal: 24 },
  option: { maxWidth: "88%", borderRadius: 24, paddingHorizontal: 20, paddingVertical: 12 },
  optionText: { fontSize: 18, fontWeight: "700" }
});
