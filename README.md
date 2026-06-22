# Habit Ledger

A lightweight habit tracker that works as a static web app and can be added to an iPhone home screen.

## Features

- Add custom habits
- Pick a color for each habit
- Check habits off by day
- Move between weeks
- Track today's completion percentage
- See current streaks
- Offline-ready service worker
- iPhone home-screen metadata and icons

## Storage

Habit data is stored locally in the browser using `localStorage` under the key `habit-ledger-v1`.
Data stays on the device/browser where the app is used and does not sync automatically across devices.

## Run Locally

```bash
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173/
```
