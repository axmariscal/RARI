import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

const TOKEN_KEY = "@stride-coach/push-token";

export async function hasNotificationsOn(): Promise<boolean> {
  return (await AsyncStorage.getItem(TOKEN_KEY)) !== null;
}

/** Asks for permission and links this phone to the signed-in account. */
export async function turnOnNotifications(): Promise<void> {
  if (!supabase) throw new Error("Notifications need a signed-in account.");
  if (Platform.OS === "web") throw new Error("Notifications work in the phone app only.");
  const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (typeof projectId !== "string") throw new Error("Notifications aren’t set up for this version of Rari yet.");

  // Loaded here because Expo Go on Android can't load this module at all.
  const Notifications = await import("expo-notifications");
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "Reminders", importance: Notifications.AndroidImportance.DEFAULT });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") throw new Error("Notifications are off for Rari. Turn them on in your phone’s Settings, then try again.");
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc("register_push_token", { p_token: token });
  if (error) throw error;
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

/** Unlinks this phone, so the next person to use it doesn't get this account's reminders. */
export async function turnOffNotifications(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token || !supabase) return;
  const { error } = await supabase.rpc("remove_push_token", { p_token: token });
  if (error) throw error;
  await AsyncStorage.removeItem(TOKEN_KEY);
}
