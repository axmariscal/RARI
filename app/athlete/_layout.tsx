import { NativeTabs } from "expo-router/native-tabs";
import { WorkspaceGate } from "@/components/navigation/WorkspaceGate";
import { hideTabLabels, useTabBarTheme } from "@/components/navigation/tabBarTheme";
import { useMessages } from "@/lib/MessagesContext";

export default function AthleteTabs() {
  const tabBarTheme = useTabBarTheme();
  const { unconfirmed } = useMessages();
  return (
    <WorkspaceGate role="athlete">
      <NativeTabs {...tabBarTheme}>
        <NativeTabs.Trigger name="today">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Today</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="figure.run" md="directions_run" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="calendar">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Calendar</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="messages">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Messages</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} md="chat_bubble" />
          {unconfirmed.length ? <NativeTabs.Trigger.Badge>{String(unconfirmed.length)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="account">
          <NativeTabs.Trigger.Label hidden={hideTabLabels}>Account</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} md="account_circle" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </WorkspaceGate>
  );
}
