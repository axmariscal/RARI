import { useEffect, useRef, type ComponentRef } from "react";
import { Platform, type View } from "react-native";

/** Fingers resting on the trackpad for this long means they're done. */
const REST = 260;
/** Far enough to count without waiting for the fingers to stop. */
const FAR = 170;
/** A trackpad keeps scrolling after the fingers lift. That must not move the next card too. */
const COASTING = 160;
let coastingUntil = 0;

interface Swipe {
  enabled: boolean;
  onMove: (x: number, y: number) => void;
  onEnd: () => void;
}

/** Lets two fingers on a laptop's trackpad swipe a card, like a finger on a phone. Does nothing on phones. */
export function useTrackpad({ enabled, onMove, onEnd }: Swipe) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const handlers = useRef({ onMove, onEnd });
  useEffect(() => {
    handlers.current = { onMove, onEnd };
  });

  useEffect(() => {
    const element = ref.current as unknown as HTMLElement | null;
    if (Platform.OS !== "web" || !enabled || !element) return;
    let x = 0;
    let y = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      clearTimeout(timer);
      timer = undefined;
      x = 0;
      y = 0;
      handlers.current.onEnd();
    };
    const scroll = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const now = Date.now();
      if (now < coastingUntil) {
        coastingUntil = now + COASTING;
        event.preventDefault();
        return;
      }
      // Up and down still scrolls the page, unless a swipe is already under way.
      if (!timer && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      // Otherwise the browser would go back a page.
      event.preventDefault();
      x -= event.deltaX;
      y -= event.deltaY;
      handlers.current.onMove(x, y);
      clearTimeout(timer);
      if (Math.abs(x) > FAR) {
        coastingUntil = now + COASTING;
        finish();
      } else {
        timer = setTimeout(finish, REST);
      }
    };
    element.addEventListener("wheel", scroll, { passive: false });
    return () => {
      element.removeEventListener("wheel", scroll);
      clearTimeout(timer);
    };
  }, [enabled]);

  return ref;
}
