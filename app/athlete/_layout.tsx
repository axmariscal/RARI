import { NativeTabs } from "expo-router/native-tabs";
import { WorkspaceGate } from "@/components/navigation/WorkspaceGate";
import { tabBarTheme } from "@/components/navigation/tabBarTheme";
import { useMessages } from "@/lib/MessagesContext";

export default function AthleteTabs() {
  const { unconfirmed } = useMessages();
  return (
    <WorkspaceGate role="athlete">
      <NativeTabs {...tabBarTheme}>
        <NativeTabs.Trigger name="today">
          <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="figure.run" md="directions_run" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="calendar">
          <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="messages">
          <NativeTabs.Trigger.Label>Messages</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "megaphone", selected: "megaphone.fill" }} md="campaign" />
          {unconfirmed.length ? <NativeTabs.Trigger.Badge>{String(unconfirmed.length)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="account">
          <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} md="account_circle" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </WorkspaceGate>
  );
}
