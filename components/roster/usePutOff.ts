import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const KEY = "@stride-coach/put-off-cards";

/** Cards set aside until tomorrow, with ways to add one and bring one back. Remembered on this device. Keys start with the day they belong to. */
export function usePutOff(today: string): [string[], (key: string) => void, (key: string) => void] {
  const [keys, setKeys] = useState<string[]>([]);

  useEffect(() => {
    void AsyncStorage.getItem(KEY)
      .then((raw) => {
        const saved: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(saved)) setKeys(saved.filter((key) => typeof key === "string" && key.startsWith(today)));
      })
      // Worst case, a card the coach set aside comes back.
      .catch((caught: unknown) => console.warn("Unable to read set-aside cards.", caught));
  }, [today]);

  const change = useCallback((getNext: (current: string[]) => string[]) => {
    setKeys((current) => {
      const next = getNext(current);
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((caught: unknown) => console.warn("Unable to save set-aside cards.", caught));
      return next;
    });
  }, []);
  const putOff = useCallback((key: string) => change((current) => [...current, key]), [change]);
  const bringBack = useCallback((key: string) => change((current) => current.filter((item) => item !== key)), [change]);

  return [keys, putOff, bringBack];
}
