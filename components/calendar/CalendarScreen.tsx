import { useCallback, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import Animated, { FadeIn, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Pager } from "@/components/calendar/Pager";
import { KindMark, ROW_HEIGHT, WeekRow } from "@/components/calendar/WeekRow";
import { PageBar, TopInset, usePullToRefresh, WEB_TAB_BAR_SPACE } from "@/components/ui/Screen";
import {
  getDayMarks, getGridRow, getLandingDate, getMonthWeeks, getMonthIndex, getMonthStart, getWeekIndex, getWeekStart, KIND_LABELS, MONTH_COUNT, WEEK_COUNT
} from "@/lib/calendar";
import { addDays, fromISODate, getMonday, getWeekDates } from "@/lib/mileage";
import type { LockedWorkout, Workout } from "@/types";

const TITLE_HEIGHT = 52;
const WEEKDAYS_HEIGHT = 24;
const GRID_HEIGHT = ROW_HEIGHT * 6;
/** One hidden row more than a month shows, so its last week has something to peek at too. */
const RENDERED_HEIGHT = GRID_HEIGHT + ROW_HEIGHT;
/** Room for the handle that shows the calendar can be pulled. */
const EDGE = 18;
/** How much of the following week shows under a folded calendar. */
const PEEK = 28;
const TOP = TITLE_HEIGHT + WEEKDAYS_HEIGHT;
const OPEN_HEIGHT = TOP + GRID_HEIGHT + EDGE;
/** How far to scroll before the month has folded into one week. */
const FOLD = GRID_HEIGHT - ROW_HEIGHT - PEEK;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const PINNED = { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" } as const;
const VEIL = { position: "absolute", left: 0, right: 0, top: ROW_HEIGHT, height: PEEK } as const;
const FOLDED_OFFSET = { x: 0, y: FOLD };
const NO_LOCKED: LockedWorkout[] = [];

interface Props {
  /** For a calendar opened from another page. On its own tab, the month is the title. */
  bar?: ComponentProps<typeof PageBar>;
  workouts: Workout[];
  locked?: LockedWorkout[];
  selectedDate: string;
  today: string;
  onSelectDate: (date: string) => void;
  onRefresh?: () => Promise<void>;
  /** Opens on one week instead of the whole month. */
  startFolded?: boolean;
  /** Shown beside the selected day, such as the week's miles. */
  dayDetail?: string;
  /** The selected day. */
  children: ReactNode;
}

/**
 * A month that follows the finger: swipe sideways to change month, scroll down and it folds
 * into the selected week, then swipe sideways to change week. A sliver of the following week and
 * a handle hint that it pulls back down. The selected day sits underneath.
 */
export function CalendarScreen({ bar, workouts, locked = NO_LOCKED, selectedDate, today, onSelectDate, onRefresh, startFolded = false, dayDetail, children }: Props) {
  const refreshControl = usePullToRefresh(onRefresh);
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(startFolded ? FOLD : 0);
  const [width, setWidth] = useState(0);
  // Starts as the full screen, so the page is long enough to open already folded.
  const [viewHeight, setViewHeight] = useState(useWindowDimensions().height);
  const [folded, setFolded] = useState(startFolded);
  const placed = useRef(false);
  const row = getGridRow(selectedDate);
  const marks = useMemo(() => getDayMarks(workouts, locked, today), [workouts, locked, today]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  useAnimatedReaction(() => scrollY.value >= FOLD - 1, (now, before) => {
    if (now !== before) scheduleOnRN(setFolded, now);
  });

  // The calendar lives inside the scrolling page, so dragging it scrolls. It is pushed down by
  // exactly as much as the page moved up, which keeps it still while its lower edge rises.
  const pinned = useAnimatedStyle(() => ({
    height: OPEN_HEIGHT - Math.min(Math.max(scrollY.value, 0), FOLD),
    transform: [{ translateY: Math.max(scrollY.value, 0) }]
  }));
  // Rows above the selected week slide out of the top as the rows below it are covered.
  const grid = useAnimatedStyle(() => ({
    transform: [{ translateY: -row * ROW_HEIGHT * Math.min(Math.max(scrollY.value / FOLD, 0), 1) }]
  }));

  const renderMonth = useCallback((index: number) => {
    const month = getMonthStart(index).slice(0, 7);
    return (
      <View style={{ width, height: RENDERED_HEIGHT }}>
        {getMonthWeeks(`${month}-01`, 7).map((weekStart) => (
          <WeekRow key={weekStart} weekStart={weekStart} marks={marks} month={month} today={today} selectedDate={selectedDate.startsWith(month) && getMonday(selectedDate) === weekStart ? selectedDate : null} onSelect={onSelectDate} />
        ))}
      </View>
    );
  }, [marks, onSelectDate, selectedDate, today, width]);
  const renderWeek = useCallback((index: number) => {
    const weekStart = getWeekStart(index);
    return (
      <View style={{ width, height: ROW_HEIGHT + PEEK, overflow: "hidden" }}>
        <WeekRow weekStart={weekStart} marks={marks} today={today} selectedDate={getMonday(selectedDate) === weekStart ? selectedDate : null} onSelect={onSelectDate} />
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <WeekRow weekStart={addDays(weekStart, 7)} marks={marks} today={today} selectedDate={null} onSelect={onSelectDate} />
        </View>
      </View>
    );
  }, [marks, onSelectDate, selectedDate, today, width]);

  const veil = useAnimatedStyle(() => ({ opacity: 0.65 * Math.min(Math.max(scrollY.value / FOLD, 0), 1) }));

  // Browsers ignore a starting scroll position, so they are moved there once instead.
  const onLayout = (event: LayoutChangeEvent) => {
    setViewHeight(event.nativeEvent.layout.height);
    if (Platform.OS !== "web" || !startFolded || placed.current) return;
    placed.current = true;
    scroll.current?.scrollTo({ y: FOLD, animated: false });
  };

  const goToMonth = useCallback((index: number) => onSelectDate(getLandingDate(index, today)), [onSelectDate, today]);
  // Keeps the weekday, so swiping weeks from a Tuesday goes Tuesday to Tuesday.
  const goToWeek = useCallback((index: number) => {
    const weekday = getWeekDates(selectedDate).indexOf(selectedDate);
    onSelectDate(addDays(getWeekStart(index), weekday));
  }, [onSelectDate, selectedDate]);

  const step = (direction: number) => folded ? goToWeek(getWeekIndex(selectedDate) + direction) : goToMonth(getMonthIndex(selectedDate) + direction);
  const toggleFold = () => scroll.current?.scrollTo({ y: folded ? 0 : FOLD, animated: true });
  const unit = folded ? "week" : "month";
  const title = fromISODate(selectedDate).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const dayTitle = fromISODate(selectedDate).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <View className="flex-1 bg-canvas">
      <TopInset />
      {bar ? <PageBar {...bar} /> : null}
      <Animated.ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        onLayout={onLayout}
        contentOffset={startFolded ? FOLDED_OFFSET : undefined}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // Never rests with the month half folded. Past the fold it scrolls freely.
        snapToOffsets={[0, FOLD]}
        snapToEnd={false}
        decelerationRate="normal"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
      >
        <View className="mx-auto w-full max-w-2xl px-3" style={{ minHeight: viewHeight + FOLD, paddingTop: OPEN_HEIGHT, paddingBottom: Platform.OS === "web" ? WEB_TAB_BAR_SPACE : 32 }}>
          <Animated.View key={selectedDate} entering={FadeIn.duration(160)}>
            <View className="px-2 pt-4">
              <View className="mb-3 flex-row items-baseline justify-between gap-3">
                <Text accessibilityRole="header" className="text-base font-bold text-ink">{selectedDate === today ? "Today" : dayTitle}</Text>
                {dayDetail ? <Text className="text-sm text-muted">{dayDetail}</Text> : null}
              </View>
              {children}
              <View className="mt-6 flex-row flex-wrap justify-center gap-x-4 gap-y-2">
                {(Object.keys(KIND_LABELS) as (keyof typeof KIND_LABELS)[]).map((kind) => (
                  <View key={kind} className="flex-row items-center gap-1.5">
                    <KindMark kind={kind} />
                    <Text className="text-xs text-muted">{KIND_LABELS[kind]}</Text>
                  </View>
                ))}
              </View>
            </View>
          </Animated.View>

          {/* Class names on animated views are ignored in browsers, so the layout is a style. */}
          <Animated.View style={[PINNED, pinned]}>
            <View className="flex-1 bg-canvas px-3">
              <View onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
                <View className="flex-row items-center pl-2" style={{ height: TITLE_HEIGHT }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${folded ? "Show the whole month" : "Show one week"}`} onPress={toggleFold} className="h-11 flex-1 justify-center">
                    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit className="text-[26px] font-bold tracking-tight text-ink">{title}</Text>
                  </Pressable>
                  {selectedDate !== today ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => onSelectDate(today)} className="h-11 justify-center px-3">
                      <Text className="text-base font-semibold text-accent">Today</Text>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${unit}`} onPress={() => step(-1)} className="h-11 w-11 items-center justify-center">
                    <Text className="text-2xl text-accent">‹</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Next ${unit}`} onPress={() => step(1)} className="h-11 w-11 items-center justify-center">
                    <Text className="text-2xl text-accent">›</Text>
                  </Pressable>
                </View>
                <View className="flex-row" style={{ height: WEEKDAYS_HEIGHT }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {WEEKDAYS.map((day, index) => <Text key={index} className="flex-1 text-center text-xs font-semibold text-muted">{day}</Text>)}
                </View>
              </View>
              {width > 0 ? (
                <View className="overflow-hidden" style={{ height: GRID_HEIGHT }}>
                  {/* Both stay ready and only trade places once folded, when they look identical. */}
                  <Animated.View style={[grid, { opacity: folded ? 0 : 1 }]} pointerEvents={folded ? "none" : "auto"} accessibilityElementsHidden={folded} importantForAccessibility={folded ? "no-hide-descendants" : "auto"}>
                    <Pager index={getMonthIndex(selectedDate)} count={MONTH_COUNT} width={width} height={RENDERED_HEIGHT} animated={!folded} renderPage={renderMonth} onSettle={goToMonth} />
                  </Animated.View>
                  <View className="absolute left-0 top-0" style={{ opacity: folded ? 1 : 0 }} pointerEvents={folded ? "auto" : "none"} accessibilityElementsHidden={!folded} importantForAccessibility={folded ? "auto" : "no-hide-descendants"}>
                    <Pager index={getWeekIndex(getMonday(selectedDate))} count={WEEK_COUNT} width={width} height={ROW_HEIGHT + PEEK} animated={folded} renderPage={renderWeek} onSettle={goToWeek} />
                  </View>
                  {/* Tapping the sliver opens the month rather than picking a half-hidden day. */}
                  <Animated.View style={[VEIL, veil]} pointerEvents="none"><View className="flex-1 bg-canvas" /></Animated.View>
                  {folded ? <Pressable accessible={false} onPress={toggleFold} style={VEIL} /> : null}
                </View>
              ) : null}
            </View>
            <View className="absolute bottom-0 left-0 right-0 items-center justify-center border-b border-line bg-canvas" style={{ height: EDGE }} pointerEvents="none">
              <View className="h-1 w-9 rounded-full bg-track" />
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}
