# Yogya — Remix & Bring Your Own Firebase Guide

Yogya works out of the box with any Firebase project. When you remix or clone this app, connect your own Firebase project using **any** of the 3 methods below:

## Option 1: Configure Directly in the App UI (`/firebase-setup`)
1. Open `/firebase-setup` (or load the app — if `firebase-applet-config.json` contains placeholder values, Yogya opens the Firebase Setup wizard automatically).
2. Paste your Firebase Web App snippet (`const firebaseConfig = { ... };`) or JSON from **Firebase Console → Project Settings → Your apps**.
3. Click **Test Connection**, then **Save & Connect This Firebase**.
4. To make the config permanent for all visitors of your remix, copy the generated `firebase-applet-config.json` or `.env` snippet on that page.

## Option 2: Update `firebase-applet-config.json` (or `.env`)
- **AI Studio / JSON file**: Replace `firebase-applet-config.json` with your Firebase project's config (`firestoreDatabaseId` can be omitted or set to `"(default)"` for standard Firestore databases).
- **Environment Variables**: Copy `.env.example` to `.env.local` and set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, etc.

## Step-by-Step Setup on a Fresh Firebase Project
1. **Authentication**: Enable **Email/Password** and **Google** in Firebase Console → Authentication → Sign-in method, and add your app domain under **Authorized domains**.
2. **Firestore Security Rules**: Create a Firestore database and deploy `firestore.rules` (either via `firebase deploy --only firestore:rules` or by copying `firestore.rules` from `/firebase-setup` into the Firebase Console Rules editor).
3. **Claim Staff Seat & Seed Scholarships**: Visit `/admin-portal` to create the first staff account (up to 3 seats via first-3-wins), then click **Sync 103 Starter Schemes** inside `/admin` to populate Firestore.
