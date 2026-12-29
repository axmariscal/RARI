// Sends coaches the notifications that are due. Runs on Supabase (Deno), called every 15 minutes
// by the schedule described in the README. The database decides who gets what, and never twice.
import { createClient } from "npm:@supabase/supabase-js@2";

interface Notification {
  coach_id: string;
  title: string;
  body: string;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH_SIZE = 100; // Expo's limit per request.

async function send(messages: object[]): Promise<{ status: string; details?: { error?: string } }[]> {
  // Notifications are already marked as sent, so a brief outage is worth retrying.
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messages)
      });
      if (!response.ok) throw new Error(`Expo answered ${response.status}: ${await response.text()}`);
      return (await response.json()).data;
    } catch (caught) {
      if (attempt === 3) throw caught;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

Deno.serve(async (request) => {
  const secret = Deno.env.get("REMINDERS_SECRET");
  if (!secret || request.headers.get("x-reminders-secret") !== secret) return new Response("Not allowed", { status: 401 });

  const database = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await database.rpc("claim_coach_notifications");
  if (error) {
    console.error("Unable to work out reminders.", error);
    return new Response("Unable to work out reminders", { status: 500 });
  }
  const notifications = data as Notification[];
  if (!notifications.length) return Response.json({ sent: 0 });

  const { data: tokens, error: tokenError } = await database
    .from("push_tokens")
    .select("token, user_id")
    .in("user_id", [...new Set(notifications.map((item) => item.coach_id))]);
  if (tokenError) {
    console.error("Unable to load phones.", tokenError);
    return new Response("Unable to load phones", { status: 500 });
  }

  const messages = notifications.flatMap((item) => tokens
    .filter((token) => token.user_id === item.coach_id)
    .map((token) => ({ to: token.token, title: item.title, body: item.body, sound: "default" })));

  let failed = 0;
  for (let start = 0; start < messages.length; start += BATCH_SIZE) {
    const batch = messages.slice(start, start + BATCH_SIZE);
    try {
      const results = await send(batch);
      const gone = batch.filter((_, index) => results[index]?.details?.error === "DeviceNotRegistered").map((message) => message.to);
      failed += results.filter((result) => result.status !== "ok").length;
      if (gone.length) await database.from("push_tokens").delete().in("token", gone);
    } catch (caught) {
      failed += batch.length;
      console.error("Unable to send a batch of reminders.", caught);
    }
  }
  return Response.json({ sent: messages.length - failed, failed });
});
