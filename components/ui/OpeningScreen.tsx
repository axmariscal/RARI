import { Image, View } from "react-native";
import { StatusBar } from "expo-status-bar";

/** Carries on from the native opening screen while the account loads. Matches expo-splash-screen in app.json. */
export function OpeningScreen() {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Opening Mari" style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#2A1035" }}>
      <StatusBar style="light" />
      <Image source={require("../../assets/logo/m-pink.png")} resizeMode="contain" style={{ width: 140, height: 106 }} />
    </View>
  );
}
