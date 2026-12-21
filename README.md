# Stride Coach

An iOS-first running-coach app built with Expo, Expo Router, React Native, NativeWind, and Supabase. The first release covers athlete rosters and manually planned daily, weekly, and monthly training.

## Get started

```sh
npm install
npm run start
```

`npm run start` uses LAN mode for device QR scanning. Keep your iPhone and computer on the same Wi-Fi, install Expo Go on the phone, then scan the QR code. For the iOS simulator, press **i** in Expo. Run `npm run web` for the responsive web companion.

Without Supabase credentials, the app opens in **Local demo mode** with sample athletes and workouts. Changes persist on the device. To use Supabase:

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL editor.
2. If you have already run the earlier schema, run the updated SQL again to add account roles, athlete accounts, private avatar storage, and access policies.
3. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local Expo environment file, then restart Expo.
4. Choose **Coach** or **Athlete** on the sign-in screen. Create a coach account, add an athlete, and use **Invite athlete** on their schedule to generate a one-time code. Share it directly with them. They can create an athlete account with the code, or sign in to an existing account as an athlete and redeem the code from the setup screen. If email confirmation is on, they confirm and sign in as an athlete to finish linking.
5. Athletes can view their assigned schedule and optionally add a profile photo. Photos are center-cropped, resized to 512 × 512 JPEG, compressed, and stored in a private bucket with a 1 MB limit.
6. A single login can have both workspaces. After linking an athlete profile to an existing coach login, use **Athlete workspace** and **Coach workspace** to switch without signing out. Workspace choice only controls the app view; Supabase row-level security continues to enforce access.

The Supabase client persists sessions in AsyncStorage and refreshes tokens while the native app is active. Next.js cookie helpers and middleware are not used in this Expo app.
The client uses only the Supabase publishable key. Never put a service-role key in the app.

## v1 scope

- Responsive athlete roster with this-week mileage summaries.
- Manual workout assignment (planned miles and free-form notes).
- Day, week, and month schedule views.
- No wearable integrations, GPS tracking, auto-generated plans, or structured interval builder.
