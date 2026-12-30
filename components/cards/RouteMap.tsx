import { StyleSheet, useColorScheme, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { getRouteRegion } from "@/lib/route";
import { useTheme } from "@/theme";
import type { RoutePoint } from "@/types";

/** Where a run went, on the phone's own map. A picture rather than a map to explore, so the card can still be swiped. */
export function RouteMap({ route }: { route: RoutePoint[] }) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const line = route.map(([latitude, longitude]) => ({ latitude, longitude }));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Map of the run" pointerEvents="none" className="flex-1 overflow-hidden rounded-2xl">
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={getRouteRegion(route)}
        userInterfaceStyle={scheme === "dark" ? "dark" : "light"}
        mapType="mutedStandard"
        showsPointsOfInterests={false}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        <Polyline coordinates={line} strokeColor={theme.accent} strokeWidth={4} lineJoin="round" lineCap="round" />
        <Marker coordinate={line[0]} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={[styles.start, { backgroundColor: theme.surface, borderColor: theme.accent }]} />
        </Marker>
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({ start: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 } });
