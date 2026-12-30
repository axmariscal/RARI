# Mari

An iOS-first running-coach app built with Expo, Expo Router, React Native, NativeWind, and Supabase. The first release covers athlete rosters and manually planned daily, weekly, and monthly training.

## Get started

```sh
npm install
npm run start
```

`npm run start` uses LAN mode for device QR scanning. Keep your iPhone and computer on the same Wi-Fi, install Expo Go on the phone, then scan the QR code. For the iOS simulator, press **i** in Expo. Run `npm run web` for the responsive web companion.

Without Supabase credentials, the app opens in **Local demo mode** with sample athletes and workouts. Changes persist on the device. **Account → Switch to athlete view** shows the app as Jordan, one of the sample athletes; both views share the same data, so a run finished there turns up on the coach's cards. To use Supabase:

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL editor.
2. If you have already run the earlier schema, run the updated SQL again to add account roles, athlete accounts, private avatar storage, workout activity types, athlete run logs, team announcements, and access policies. Existing zero-mile workout rows migrate to explicit rest days; their notes are retained.
3. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local Expo environment file, then restart Expo.
4. Choose **Coach** or **Athlete** on the sign-in screen. Create a coach account, add an athlete, and use **Invite athlete** on their schedule to generate a one-time code. Share it directly with them. They can create an athlete account with the code, or sign in to an existing account as an athlete and redeem the code from the setup screen. If email confirmation is on, they confirm and sign in as an athlete to finish linking.
5. Athletes can view their assigned schedule, mark runs complete, optionally record actual mileage separately from planned mileage, and add a profile photo. Photos are center-cropped, resized to 512 × 512 JPEG, compressed, and stored in a private bucket with a 1 MB limit.
6. A single login can have both workspaces. After linking an athlete profile to an existing coach login, use **Switch to athlete view** and **Switch to coach view** in Account to switch without signing out. Workspace choice only controls the app view; Supabase row-level security continues to enforce access.

### Turning on coach reminders (optional)

Everything except push notifications works after running `supabase/schema.sql`. Push also needs:

1. An Expo project: run `npx eas-cli init`, which adds its id to `app.json`, then make a development or store build. Push notifications need a real phone.
2. The sender. Choose a long random secret, then run `npx supabase functions deploy coach-reminders` and `npx supabase secrets set REMINDERS_SECRET=<your secret>`.
3. A schedule. In the Supabase dashboard, open **Integrations → Cron** and call the `coach-reminders` function every 15 minutes with the header `x-reminders-secret: <your secret>`.

Coaches then turn notifications on from **Account**.

The Supabase client persists sessions in AsyncStorage and refreshes tokens while the native app is active. Next.js cookie helpers and middleware are not used in this Expo app.
The client uses only the Supabase publishable key. Never put a service-role key in the app.

## v1 scope

- Responsive athlete roster with this-week mileage summaries.
- Coach-assigned runs (positive planned mileage), explicit rest days, and cross-training sessions; days with no entry remain unplanned. Coaches can remove plans without deleting completed-run history.
- Athlete run completion and optional actual mileage, stored separately from coach-owned planned mileage.
- Weekly and monthly starter templates from 10 to 120 miles, with 0–5 selectable quality workout days, automatic rest-day placement by default or optional manual weekday rest selection, confirmation for more than two selected rest days, optional double-threshold days, a Saturday/Sunday long run, and double-run split notes at 65+ miles. Seven rest days create a zero-mile recovery week. The default week has workouts on Monday and Thursday, a long run on Saturday and Sunday off, or an easy run if there are no rest days. Monthly plans can build up or hold steady, adding fewer miles a week at lower mileage, start quality workouts in a selected week, and preview daily mileage by expanding each week.
- A calendar for athletes and coaches: swipe between months, pull the handle down for the month or push it up for one week, and see the selected week as a list underneath. Tapping a day opens it in the list. A filled dot is done, an open one is planned and a grey one was missed; long runs have a bigger dot. It opens on one week for athletes and on the month for coaches. Browsers change months with the arrows instead of swiping.
- Athlete Home is a short stack of cards: today, a team message or coach reply, tomorrow, and the race or progress ahead. Tap an edge to bring a card up, turn it over for the whole workout, and hold to finish the run. A Progress page shows miles for the last eight weeks, the road to a goal race, and milestones.
- Coach Home is a stack of cards to answer: health reports, finished runs with worrying ones first, missed runs and planning. Answering one brings up the next. The Athletes tab lists everyone with how they are doing and their week as dots.
- Run details: athletes can add miles, time, average heart rate and where they ran (outside, treadmill, track) by hand. Coaches see them, with the pace, on the run's card.
- To do: planning, invites and hidden workouts wait under the coach's cards. Cards are plum; an orange label marks an athlete who may need care. A run with a GPS route shows it on a map (its shape only, in browsers). For now only demo data has routes.
- Swipe replies: each finished run is a card on the coach's Home. Swiping right sends one of three replies, chosen by the angle and suited to how the run felt; swiping left writes a message. Injury reports and missed runs work the same way, with replies that suit them. The next card already lies underneath. Replies can be undone, and coaches can write their own in Account.
- Team messages: athletes confirm with **Got it** and coaches see who has.
- Events: a practice, race, meeting or meet-up with a date is listed at the top of Messages, soonest first, and athletes answer **Going** or **Can't make it**. Today's event sits at the top of Home and the next ones at the bottom; each also shows in the calendar's week list. Changing the details asks everyone again. There are no group replies or private messages yet.
- Run feedback: athletes rate how a run felt from 1 to 5 and can add a note; coaches reply to the run. Weeks on plan counts weeks with at least 80% of planned runs and rest days followed. Coaches can excuse a week.
- Plan release: coaches choose when athletes see workouts (right away, weekly, the night before, on the day, or by hand) and can override any workout. The database withholds miles and notes until then, not just the screen.
- Injury, illness and away reports, visible only to the athlete and their coach.
- Coach reminders: health reports arrive right away; everything else is one summary a day and at most two planning alerts, never between 9 PM and 7 AM.
- No wearable integrations, GPS tracking, auto-generated plans, or structured interval builder.
