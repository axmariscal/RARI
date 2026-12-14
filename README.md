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
2. Copy `.env.example` to `.env.local` and set your project URL and publishable key.
3. Restart Expo. Create an account from the sign-in screen; athletes and workouts are scoped to that coach by row-level security.

The Supabase client persists sessions in AsyncStorage and refreshes tokens while the native app is active. Next.js cookie helpers and middleware are not used in this Expo app.

## v1 scope

- Responsive athlete roster with this-week mileage summaries.
- Manual workout assignment (planned miles and free-form notes).
- Day, week, and month schedule views.
- No wearable integrations, GPS tracking, auto-generated plans, or structured interval builder.
