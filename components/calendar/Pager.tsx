import { memo, useCallback, useEffect, useMemo, useRef, type ReactElement } from "react";
import { FlatList } from "react-native";

export interface PagerProps {
  index: number;
  count: number;
  width: number;
  height: number;
  /** Changing pages with a button or a tap slides there when true and cuts when false. */
  animated: boolean;
  renderPage: (index: number) => ReactElement;
  /** Called once a swipe has settled on another page. */
  onSettle: (index: number) => void;
}

/**
 * Pages that follow the finger. The phone's own scrolling does the work, so a swipe stays
 * smooth even while the app is busy, and only pages near the current one are drawn.
 * Browsers use Pager.web.tsx.
 */
export const Pager = memo(function Pager({ index, count, width, height, animated, renderPage, onSettle }: PagerProps) {
  const pages = useMemo(() => Array.from({ length: count }, (_, page) => page), [count]);
  const list = useRef<FlatList<number>>(null);
  const settled = useRef(index);
  // Sliding to a page from a button also reports when it stops, which must not be taken for a swipe.
  const swiping = useRef(false);
  const getItemLayout = useCallback((_: unknown, page: number) => ({ length: width, offset: width * page, index: page }), [width]);

  useEffect(() => {
    if (settled.current === index) return;
    const isNeighbor = Math.abs(settled.current - index) === 1;
    settled.current = index;
    swiping.current = false;
    list.current?.scrollToIndex({ index, animated: animated && isNeighbor });
  }, [animated, index]);

  const settle = (offset: number) => {
    const next = Math.round(offset / width);
    if (!swiping.current || next === settled.current || next < 0 || next >= count) return;
    settled.current = next;
    onSettle(next);
  };

  return (
    <FlatList
      ref={list}
      // A new width needs new offsets, which are only read when the list is created.
      key={width}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      style={{ width, height }}
      data={pages}
      extraData={renderPage}
      keyExtractor={String}
      renderItem={({ item }) => renderPage(item)}
      getItemLayout={getItemLayout}
      initialScrollIndex={index}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      windowSize={3}
      onScrollBeginDrag={() => { swiping.current = true; }}
      onMomentumScrollEnd={({ nativeEvent }) => settle(nativeEvent.contentOffset.x)}
    />
  );
});
