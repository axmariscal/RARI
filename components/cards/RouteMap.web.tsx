import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { fitRoute } from "@/lib/route";
import { useTheme } from "@/theme";
import type { RoutePoint } from "@/types";

/** The shape of a run. Browsers have no built-in map, and asking a map service would tell it where the athlete runs. */
export function RouteMap({ route }: { route: RoutePoint[] }) {
  const theme = useTheme();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const points = width && height ? fitRoute(route, width, height, 14) : [];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Shape of the run" onLayout={(event) => setSize(event.nativeEvent.layout)} className="flex-1 overflow-hidden rounded-2xl bg-surface/60">
      {points.length ? (
        <Svg width={width} height={height}>
          <Path d={points.map(({ x, y }, index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")} stroke={theme.accent} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          <Circle cx={points[0].x} cy={points[0].y} r={5} fill={theme.surface} stroke={theme.accent} strokeWidth={3} />
        </Svg>
      ) : null}
    </View>
  );
}
