# Habit Ledger

A lightweight habit tracker that works as a static web app and can be added to an iPhone home screen.

## Features

- Add custom habits
- Pick a color for each habit
- Check habits off by day
- Move between weeks
- Track today's completion percentage
- See current streaks
- Sync through a Google Sheet
- Offline-ready service worker
- iPhone home-screen metadata and icons

## Storage

Habit data is cached locally in the browser using `localStorage` under the key `habit-ledger-v1`.
When Google Sheet sync is configured, the central copy is stored in this spreadsheet:

```text
https://docs.google.com/spreadsheets/d/1LNhzdi8fpgHp2u2tA8I5kNHg_kJMQe44AMK9Nx2hgiQ/edit
```

The Apps Script bridge writes:

- `HabitData`: one JSON snapshot used by the app
- `Habits`: readable habit rows
- `Completions`: readable historical completion rows

## Google Sheet Sync Setup

1. Open the Google Sheet.
2. Go to Extensions -> Apps Script.
3. Paste the contents of `apps-script/Code.gs` into the Apps Script editor.
4. Click Save.
5. Click Deploy -> New deployment.
6. Choose type: Web app.
7. Execute as: Me.
8. Who has access: Anyone.
9. Click Deploy and authorize it.
10. Copy the Web app URL.
11. Paste that URL into `sheet-config.js` as `SHEET_SYNC_ENDPOINT`.

```js
export const SHEET_SYNC_ENDPOINT = "https://script.google.com/macros/s/.../exec";
```

The deployment URL is effectively the write key for the sheet, so do not share it publicly beyond the app repo if you want to keep edits private.

## Run Locally

```bash
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173/
```
