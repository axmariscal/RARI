import { NativeTabs } from "expo-router/native-tabs";
import { WorkspaceGate } from "@/components/navigation/WorkspaceGate";
import { hideTabLabels, useTabBarTheme } from "@/components/navigation/tabBarTheme";

export default function CoachTabs() {
  const tabBarTheme = useTabBarTheme();
  return (
    <WorkspaceGate role="coach">
      <NativeTabs {...tabBarTheme}>
        <NativeTabs.Trigger name="home">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Home</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="athletes">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Athletes</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "person.2", selected: "person.2.fill" }} md="group" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="messages">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Messages</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} md="chat_bubble" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="account">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Account</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} md="account_circle" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </WorkspaceGate>
  );
}
