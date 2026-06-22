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

Habit data is cached locally in the browser using `localStorage` under the key `habit-ledger-v1`.
When Firebase is configured and the user is signed in, the central copy is stored in Firestore at:

```text
users/{firebaseAuthUserId}
```

Use the same email/password on iPhone and desktop to sync the same habits and history.

## Firebase Setup

1. Create a Firebase project.
2. Add a Web app in Firebase project settings.
3. Enable Authentication -> Sign-in method -> Email/Password.
4. Create a Firestore database.
5. Replace the placeholder values in `firebase-config.js` with the Firebase web app config.
6. Use these Firestore rules:

```text
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## Run Locally

```bash
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173/
```
