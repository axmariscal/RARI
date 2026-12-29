import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/theme";

const SIZE = 76;
const STROKE = 9;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

export function ProgressRing({ done, total }: { done: number; total: number }) {
  const theme = useTheme();
  const share = total ? done / total : 0;
  return (
    <View style={{ width: SIZE, height: SIZE }} className="items-center justify-center">
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.track} strokeWidth={STROKE} fill="none" />
        {share > 0 ? <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme["run-long"]} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={[share * LENGTH, LENGTH]} fill="none" /> : null}
      </Svg>
      <Text className="text-lg font-bold text-ink">{total ? `${done}/${total}` : "–"}</Text>
    </View>
  );
}
