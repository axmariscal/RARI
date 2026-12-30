import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeOutRight, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { SwipeToReply, type SwipeActions } from "@/components/cards/SwipeToReply";
import { TONES, type CardTone } from "@/components/cards/tones";
import { tick } from "@/lib/haptics";

const CARD_HEIGHT = 344;
const PEEK = 52;
const GAP = 12;
const DECK_PEEK = 12;
const DECK_SCALE = 0.94;
// Browsers keep an unseen copy of a leaving card on top for a while, which would catch the next swipe.
const LEAVING = Platform.OS === "web" ? undefined : FadeOutRight.duration(200);
const BASE_LAYER = 100;
const SETTLE = { damping: 20, stiffness: 190, mass: 0.9 };
/** More than this stops being a glance. */
export const MAX_CARDS = 4;

export interface StackCard {
  key: string;
  tone: CardTone;
  /** Top left. All that shows of a card, with the value, while it's tucked away. */
  label: string;
  /** Top right. */
  value?: string;
  /** Puts the value in orange, for someone who may need care. */
  alert?: boolean;
  front: (flip: () => void) => ReactNode;
  back?: ReactNode;
  /** Lets the open card be swiped away with a reply. */
  swipe?: SwipeActions;
}

interface Props {
  cards: StackCard[];
  /** The card on top. The others wait underneath in the order given. */
  openKey: string;
  onOpen: (key: string) => void;
  /** Without edges, the next card just peeks out below the open one, like a deck. */
  edges?: boolean;
  /** For cards that hold more than usual. */
  cardHeight?: number;
}

/**
 * One open card, with the edges of the next few below it. The next card already lies right behind
 * the open one, so it's there the moment the open one leaves. Tap an edge to bring that card up.
 */
export function CardStack({ cards, openKey, onOpen, edges: hasEdges = true, cardHeight = CARD_HEIGHT }: Props) {
  // Larger text needs a larger card. Card text stops growing at the same point.
  const scale = Math.min(Math.max(useWindowDimensions().fontScale, 1), 1.5);
  const height = cardHeight * scale;
  const peek = PEEK * scale;

  const open = cards.find((card) => card.key === openKey) ?? cards[0];
  const [next, ...rest] = cards.filter((card) => card !== open);
  // The next card can be swiped as soon as this one is let go, without waiting for it to fly off.
  const [leavingKey, setLeavingKey] = useState<string | null>(null);
  const isLeaving = leavingKey === open.key && next !== undefined;
  const hasLeft = leavingKey !== null && !cards.some((card) => card.key === leavingKey);
  useEffect(() => {
    // Once it's gone, forget it, in case it comes back unanswered.
    if (hasLeft) setLeavingKey(null);
  }, [hasLeft]);

  const edges = (next && hasEdges ? [next, ...rest] : []).slice(0, MAX_CARDS - 1);
  const getTop = (index: number) => height + GAP + index * peek;

  // A card picked while the last one is still in the stack rises from its edge. When the last
  // one has been dealt with, the next is simply uncovered.
  const last = useRef<{ open: string; tops: Map<string, number> } | null>(null);
  const wasReplaced = last.current !== null && last.current.open !== open.key && cards.some((card) => card.key === last.current?.open);
  const riseFrom = wasReplaced ? last.current?.tops.get(open.key) ?? getTop(0) : null;
  useEffect(() => {
    last.current = { open: open.key, tops: new Map(edges.map((card, index) => [card.key, getTop(index)])) };
  });

  // Cards keep their layer for as long as they're drawn: one being uncovered must not jump in
  // front of the one that's leaving.
  const layers = useRef(new Map<string, number>());
  const known = [...layers.current.values()];
  if (!layers.current.has(open.key) || wasReplaced) layers.current.set(open.key, Math.max(BASE_LAYER, ...known) + 1);
  if (next && !layers.current.has(next.key)) layers.current.set(next.key, Math.min(BASE_LAYER, ...known) - 1);
  layers.current.forEach((_, key) => {
    if (key !== open.key && key !== next?.key) layers.current.delete(key);
  });

  return (
    <View style={{ height: height + (edges.length ? GAP + edges.length * peek + 12 : next ? DECK_PEEK : 0) }}>
      {edges.map((card, index) => (
        <Edge
          key={`edge:${card.key}`}
          card={card}
          layer={index}
          top={getTop(index)}
          // Edges end just under the next one, so only the last one's rounded corners show.
          height={index === edges.length - 1 ? peek + 12 : peek + 40}
          peek={peek}
          onOpen={() => { tick(); onOpen(card.key); }}
        />
      ))}
      {(next ? [next, open] : [open]).map((card) => (
        <Card key={card.key} card={card} isOpen={card === open || isLeaving} isLeaving={card === open && isLeaving} onLeave={() => setLeavingKey(card.key)} riseFrom={card === open && hasEdges ? riseFrom : null} isDeck={!hasEdges} layer={layers.current.get(card.key) ?? BASE_LAYER} height={height} peek={peek} />
      ))}
    </View>
  );
}

function CardHeader({ card }: { card: StackCard }) {
  const { ink } = TONES[card.tone];
  return (
    <>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.5} className={`min-w-0 flex-1 text-base font-bold ${ink}`}>{card.label}</Text>
      {card.value ? (
        <View className={`max-w-[55%] ${card.alert ? "-mr-1 rounded-full bg-warm px-3 py-1" : ""}`}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.5} className={`text-base font-bold ${card.alert ? "text-warm-ink" : ink}`}>{card.value}</Text>
        </View>
      ) : null}
    </>
  );
}

interface EdgeProps {
  card: StackCard;
  layer: number;
  top: number;
  height: number;
  peek: number;
  onOpen: () => void;
}

/** The top of a waiting card, with just enough to know what it is. */
function Edge({ card, layer, top, height, peek, onOpen }: EdgeProps) {
  const y = useSharedValue(top);
  useEffect(() => {
    y.value = withSpring(top, SETTLE);
  }, [top, y]);
  const position = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[styles.card, { height, zIndex: layer }, position]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${card.label}${card.value ? `, ${card.value}` : ""}. Show this card`}
        onPress={onOpen}
        className={`flex-1 rounded-[28px] border px-5 ${TONES[card.tone].box}`}
      >
        <View className="flex-row items-center gap-3" style={{ height: peek }}><CardHeader card={card} /></View>
      </Pressable>
    </Animated.View>
  );
}

interface CardProps {
  card: StackCard;
  /** False for the card lying ready behind the open one. */
  isOpen: boolean;
  /** Flying off after a reply, so touches belong to the card underneath. */
  isLeaving: boolean;
  onLeave: () => void;
  /** Where its edge was, if it should slide up from there. */
  riseFrom: number | null;
  /** Waits slightly smaller and lower, so its bottom edge shows. */
  isDeck: boolean;
  layer: number;
  height: number;
  peek: number;
}

function Card({ card, isOpen, isLeaving, onLeave, riseFrom, isDeck, layer, height, peek }: CardProps) {
  const [flipped, setFlipped] = useState(false);
  const showsBack = flipped && isOpen;
  const waits = isDeck && !isOpen;
  const restY = waits ? DECK_PEEK + (height * (1 - DECK_SCALE)) / 2 : 0;
  const y = useSharedValue(riseFrom ?? restY);
  const scale = useSharedValue(waits ? DECK_SCALE : 1);
  const turn = useSharedValue(0);
  const { box, ink } = TONES[card.tone];

  useLayoutEffect(() => {
    if (!isOpen) setFlipped(false);
    if (isOpen && riseFrom !== null) y.value = riseFrom;
    y.value = withSpring(restY, SETTLE);
    scale.value = withSpring(waits ? DECK_SCALE : 1, SETTLE);
    // Only when the card changes places. Later renders no longer know where it came from.
  }, [isOpen, restY, scale, waits, y]);
  useEffect(() => {
    turn.value = withTiming(showsBack ? 1 : 0, { duration: 420 });
  }, [showsBack, turn]);

  const position = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: scale.value }] }));
  // Each side is only drawn while it faces the reader. Browsers don't reliably hide the far side.
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 1200 }, { rotateY: `${180 + turn.value * 180}deg` }] }));

  const flip = () => { tick(); setFlipped(true); };

  return (
    // Leaving and moving are separate layers, because both change where the card is.
    <Animated.View exiting={LEAVING} pointerEvents={isOpen && !isLeaving ? "box-none" : "none"} accessibilityElementsHidden={!isOpen} importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"} style={[styles.card, { height, zIndex: layer }]}>
      <Animated.View style={[styles.card, { height }, position]}>
        <SwipeToReply tone={card.tone} swipe={card.swipe} enabled={isOpen && !showsBack} onLeave={onLeave}>
          <Animated.View style={[styles.face, front]} pointerEvents={showsBack ? "none" : "auto"} accessibilityElementsHidden={showsBack} importantForAccessibility={showsBack ? "no-hide-descendants" : "auto"}>
            <View className={`flex-1 rounded-[28px] border px-5 pb-5 ${box}`}>
              <View className="flex-row items-center gap-3" style={{ height: peek }}><CardHeader card={card} /></View>
              <View className="flex-1">{card.front(flip)}</View>
            </View>
          </Animated.View>
          {card.back && isOpen ? (
            <Animated.View style={[styles.face, back]} pointerEvents={showsBack ? "auto" : "none"} accessibilityElementsHidden={!showsBack} importantForAccessibility={showsBack ? "auto" : "no-hide-descendants"}>
              <View className={`flex-1 rounded-[28px] border px-5 pb-5 ${box}`}>
                <View className="flex-row items-center justify-between" style={{ height: peek }}>
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.5} className={`min-w-0 flex-1 text-base font-bold ${ink}`}>{card.label}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Turn the card back over" onPress={() => { tick(); setFlipped(false); }} className="-mr-2 h-11 justify-center px-2">
                    <Text maxFontSizeMultiplier={1.5} className={`text-base font-bold ${ink}`}>Done</Text>
                  </Pressable>
                </View>
                <View className="flex-1">{card.back}</View>
              </View>
            </Animated.View>
          ) : null}
        </SwipeToReply>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", left: 0, right: 0, top: 0 },
  face: StyleSheet.absoluteFill
});
