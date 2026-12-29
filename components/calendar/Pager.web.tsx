import { View } from "react-native";
import type { PagerProps } from "@/components/calendar/Pager";

/**
 * Shows one page at a time, changed with the arrows. Browsers snap to pages that haven't been
 * drawn yet, so a swiping list drifts to the wrong month there.
 */
export function Pager({ index, width, height, renderPage }: PagerProps) {
  return <View style={{ width, height }}>{renderPage(index)}</View>;
}
