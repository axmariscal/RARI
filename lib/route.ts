import type { RoutePoint } from "@/types";

function getBounds(route: RoutePoint[]) {
  const latitudes = route.map(([latitude]) => latitude);
  const longitudes = route.map(([, longitude]) => longitude);
  return { south: Math.min(...latitudes), north: Math.max(...latitudes), west: Math.min(...longitudes), east: Math.max(...longitudes) };
}

/** The part of the map to show, with some room around the route. */
export function getRouteRegion(route: RoutePoint[]) {
  const { south, north, west, east } = getBounds(route);
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    // A minimum keeps a lap of a track from filling the map with one building.
    latitudeDelta: Math.max((north - south) * 1.3, 0.003),
    longitudeDelta: Math.max((east - west) * 1.3, 0.003)
  };
}

/** The route as points inside a box, north up, keeping its true shape. */
export function fitRoute(route: RoutePoint[], width: number, height: number, padding: number): { x: number; y: number }[] {
  const { south, north, west, east } = getBounds(route);
  // A degree of longitude gets shorter away from the equator.
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const across = (east - west) * squeeze;
  const up = north - south;
  const scale = Math.min((width - padding * 2) / (across || 1e-9), (height - padding * 2) / (up || 1e-9));
  return route.map(([latitude, longitude]) => ({
    x: width / 2 + ((longitude - west) * squeeze - across / 2) * scale,
    y: height / 2 - (latitude - south - up / 2) * scale
  }));
}
