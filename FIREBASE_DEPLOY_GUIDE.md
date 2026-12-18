# Orbit Hub — 100% FREE Firebase Spark Plan Deployment Guide (No Credit Card Needed)

Orbit Hub works in **two modes** from the exact same codebase:
1. **100% Local / Offline Mode** (Windows, macOS, or Web PWA) — zero account required, data stays strictly in local IndexedDB.
2. **Real-Time Zero-Knowledge Cloud Sync Mode (Firebase Spark FREE Plan)** — uses **Firebase Auth + Cloud Firestore + Firebase Hosting** ONLY (**no Cloud Storage / no billing card required**). Large encrypted workspaces (including PDFs/scans) are automatically split into 550 KB AES-256-GCM encrypted Firestore chunks!

---

## 5-Minute Free Setup (No Credit Card, Zero Data Leaks)

1. **Create a Firebase Project** at [console.firebase.google.com](https://console.firebase.google.com) on the **Spark (Free)** plan.
2. **Enable Authentication (FREE):**
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password** (works on Web, Windows & macOS) and **Google** (for Web App).
3. **Create Cloud Firestore (FREE — 1 GiB storage, 50k reads/day, 20k writes/day):**
   - Go to **Build → Firestore Database → Create database** → Start in **Production mode**.
   - *(Skip "Storage" completely — Orbit Hub does NOT need paid Firebase Cloud Storage!)*
4. **Paste our Strict Security Rules** from [firestore.rules](file:///c:/Users/HP/Downloads/Desktop%20App/firestore.rules) into **Firestore Database → Rules → Publish** (or deploy via CLI below).
5. **Register a Web App** in Project Settings → Your Apps → `</>` Web → copy the config into `.env` (copy `.env.example` → `.env`).
6. **Build & Deploy Free Web App + Rules:**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add   # pick your Firebase project
   npm run build
   firebase deploy --only firestore:rules,hosting
   ```
7. **Build Desktop Installers for Testers (Windows & macOS):**
   - With `.env` present, run:
     - Windows: `npx electron-builder --win nsis --publish never`
     - macOS: `npm run electron:build:mac`
   - Testers can use **100% Local Mode** OR sign in to **Orbit Cloud (Real-Time E2EE)** to sync seamlessly between Web, Windows, and macOS — completely free!
