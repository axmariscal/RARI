import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import Animated, { FadeIn, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Pager } from "@/components/calendar/Pager";
import { ROW_HEIGHT, WeekRow } from "@/components/calendar/WeekRow";
import { PageBar, TopInset, usePullToRefresh, WEB_TAB_BAR_SPACE } from "@/components/ui/Screen";
import {
  getDayMarks, getGridRow, getLandingDate, getMonthRowCount, getMonthWeeks, getMonthIndex, getMonthStart, getWeekIndex, getWeekStart, MONTH_COUNT, WEEK_COUNT
} from "@/lib/calendar";
import { addDays, fromISODate, getMonday, getWeekDates } from "@/lib/mileage";
import type { LockedWorkout, Workout } from "@/types";

const TITLE_HEIGHT = 52;
const WEEKDAYS_HEIGHT = 24;
const GRID_HEIGHT = ROW_HEIGHT * 6;
/** Room for the handle that shows the calendar can be pulled. */
const EDGE = 24;
const TOP = TITLE_HEIGHT + WEEKDAYS_HEIGHT;
const OPEN_HEIGHT = TOP + GRID_HEIGHT + EDGE;
/** How far to scroll before the month has folded into one week. */
const FOLD = GRID_HEIGHT - ROW_HEIGHT;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const PINNED = { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" } as const;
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
  /** Names the selected week, such as "This week". */
  weekTitle: string;
  /** Shown beside it, such as the week's miles. */
  weekDetail?: string;
  /** The selected week. */
  children: ReactNode;
}

/**
 * A month that follows the finger: swipe sideways to change month, scroll down and it folds
 * into the selected week, then swipe sideways to change week. A handle shows that it pulls back
 * down. The selected week is listed underneath.
 */
export function CalendarScreen({ bar, workouts, locked = NO_LOCKED, selectedDate, today, onSelectDate, onRefresh, startFolded = false, weekTitle, weekDetail, children }: Props) {
  const refreshControl = usePullToRefresh(onRefresh);
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(startFolded ? FOLD : 0);
  const [width, setWidth] = useState(0);
  // Starts as the full screen, so the page is long enough to open already folded.
  const [viewHeight, setViewHeight] = useState(useWindowDimensions().height);
  const [folded, setFolded] = useState(startFolded);
  const placed = useRef(false);
  const row = getGridRow(selectedDate);
  // Months are always scrolled as six rows, so swiping never moves the page. Shorter ones close the gap here.
  const emptyRows = (6 - getMonthRowCount(selectedDate)) * ROW_HEIGHT;
  const gap = useSharedValue(emptyRows);
  useEffect(() => {
    gap.value = withTiming(emptyRows, { duration: 220 });
  }, [emptyRows, gap]);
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
    height: OPEN_HEIGHT - Math.min(Math.max(scrollY.value, 0), FOLD) - gap.value * (1 - Math.min(Math.max(scrollY.value / FOLD, 0), 1)),
    transform: [{ translateY: Math.max(scrollY.value, 0) }]
  }));
  const below = useAnimatedStyle(() => ({
    transform: [{ translateY: -gap.value * (1 - Math.min(Math.max(scrollY.value / FOLD, 0), 1)) }]
  }));
  const outside = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(scrollY.value / FOLD, 0), 1) }));
  // Rows above the selected week slide out of the top as the rows below it are covered.
  const grid = useAnimatedStyle(() => ({
    transform: [{ translateY: -row * ROW_HEIGHT * Math.min(Math.max(scrollY.value / FOLD, 0), 1) }]
  }));

  const renderMonth = useCallback((index: number) => {
    const month = getMonthStart(index).slice(0, 7);
    return (
      <View style={{ width, height: GRID_HEIGHT }}>
        {getMonthWeeks(`${month}-01`).map((weekStart) => {
          const current = selectedDate.startsWith(month) && getMonday(selectedDate) === weekStart;
          return <WeekRow key={weekStart} weekStart={weekStart} marks={marks} month={month} today={today} selectedDate={current ? selectedDate : null} outsideStyle={current ? outside : undefined} onSelect={onSelectDate} />;
        })}
      </View>
    );
  }, [marks, onSelectDate, outside, selectedDate, today, width]);
  const renderWeek = useCallback((index: number) => {
    const weekStart = getWeekStart(index);
    return (
      <View style={{ width, height: ROW_HEIGHT }}>
        <WeekRow weekStart={weekStart} marks={marks} today={today} selectedDate={getMonday(selectedDate) === weekStart ? selectedDate : null} onSelect={onSelectDate} />
      </View>
    );
  }, [marks, onSelectDate, selectedDate, today, width]);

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
  const sameYear = selectedDate.slice(0, 4) === today.slice(0, 4);
  const title = fromISODate(selectedDate).toLocaleDateString(undefined, sameYear ? { month: "long" } : { month: "long", year: "numeric" });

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
          <Animated.View style={below}>
            <Animated.View key={getMonday(selectedDate)} entering={FadeIn.duration(160)}>
              <View className="px-2 pt-4">
                <View className="mb-3 flex-row items-baseline justify-between gap-3 px-1">
                  <Text accessibilityRole="header" className="text-base font-bold text-ink">{weekTitle}</Text>
                  {weekDetail ? <Text className="text-sm text-muted">{weekDetail}</Text> : null}
                </View>
                {children}
              </View>
            </Animated.View>
          </Animated.View>

          {/* Class names on animated views are ignored in browsers, so the layout is a style. */}
          <Animated.View style={[PINNED, pinned]}>
            <View className="flex-1 bg-canvas px-3">
              <View onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
                <View className="flex-row items-center pl-2" style={{ height: TITLE_HEIGHT }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${folded ? "Show the whole month" : "Show one week"}`} onPress={toggleFold} className="h-11 flex-1 justify-center">
                    <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.4} adjustsFontSizeToFit className="text-[26px] font-bold tracking-tight text-ink">{title}</Text>
                  </Pressable>
                  {selectedDate !== today ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => onSelectDate(today)} className="h-11 justify-center px-3">
                      <Text className="text-base font-semibold text-accent">Today</Text>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${unit}`} onPress={() => step(-1)} className="h-11 w-11 items-center justify-center">
                    <Text maxFontSizeMultiplier={1.1} className="text-2xl text-accent">‹</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Next ${unit}`} onPress={() => step(1)} className="h-11 w-11 items-center justify-center">
                    <Text maxFontSizeMultiplier={1.1} className="text-2xl text-accent">›</Text>
                  </Pressable>
                </View>
                <View className="flex-row" style={{ height: WEEKDAYS_HEIGHT }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {WEEKDAYS.map((day, index) => <Text key={index} maxFontSizeMultiplier={1.4} className="flex-1 text-center text-xs font-semibold text-muted">{day}</Text>)}
                </View>
              </View>
              {width > 0 ? (
                <View className="overflow-hidden" style={{ height: GRID_HEIGHT }}>
                  {/* Both stay ready and only trade places once folded, when they look identical. */}
                  <Animated.View style={[grid, { opacity: folded ? 0 : 1 }]} pointerEvents={folded ? "none" : "auto"} accessibilityElementsHidden={folded} importantForAccessibility={folded ? "no-hide-descendants" : "auto"}>
                    <Pager index={getMonthIndex(selectedDate)} count={MONTH_COUNT} width={width} height={GRID_HEIGHT} animated={!folded} renderPage={renderMonth} onSettle={goToMonth} />
                  </Animated.View>
                  <View className="absolute left-0 top-0" style={{ opacity: folded ? 1 : 0 }} pointerEvents={folded ? "auto" : "none"} accessibilityElementsHidden={!folded} importantForAccessibility={folded ? "auto" : "no-hide-descendants"}>
                    <Pager index={getWeekIndex(getMonday(selectedDate))} count={WEEK_COUNT} width={width} height={ROW_HEIGHT} animated={folded} renderPage={renderWeek} onSettle={goToWeek} />
                  </View>
                </View>
              ) : null}
            </View>
            <Pressable accessible={false} hitSlop={{ bottom: 12 }} onPress={toggleFold} className="absolute bottom-0 left-0 right-0 items-center justify-center border-b border-line bg-canvas" style={{ height: EDGE }}>
              <View className="h-[5px] w-10 rounded-full bg-track" />
            </Pressable>
          </Animated.View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}
