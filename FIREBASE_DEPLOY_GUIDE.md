# Orbit Hub — Web App + Firebase Zero-Knowledge Deployment Guide

Orbit Hub works in **two modes** from the exact same codebase:
1. **100% Local / Offline Mode** (Windows, macOS, or Web PWA) — zero account required, data stays strictly in local IndexedDB.
2. **Real-Time Zero-Knowledge Cloud Sync Mode (Firebase)** — optional sign-in that encrypts **every** micro-app (Finance, Insurance, Personal Vault, Tasks, Notes, Travel, Calendar) with **AES-256-GCM + PBKDF2-SHA256 (310,000 iterations)** in RAM before uploading to Firebase Firestore / Cloud Storage.

---

## 5-Minute Firebase Setup (Zero Data Leaks)

1. **Create a Firebase Project** at [console.firebase.google.com](https://console.firebase.google.com).
2. **Enable Authentication:**
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password** (works on Web, Windows & macOS) and **Google** (for Web App).
3. **Create Cloud Firestore & Cloud Storage:**
   - Go to **Build → Firestore Database → Create database** (Start in **Production mode**).
   - Go to **Build → Storage → Get started** (Start in **Production mode**).
4. **Deploy the Strict Security Rules & Web App:**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init   # select existing project, keep our firebase.json, firestore.rules, storage.rules
   ```
5. **Add your Web App config to `.env`** (copy `.env.example` → `.env` and fill `VITE_FIREBASE_*` from Project Settings → Your Apps → Web App).
6. **Build & Deploy Web App + Rules:**
   ```bash
   npm run build
   firebase deploy
   ```
7. **Lock Down Security in Google Cloud Console (Recommended before sharing with testers):**
   - **Enable Firebase App Check** (reCAPTCHA Enterprise) for Firestore & Storage.
   - **Restrict your Firebase Web API Key** to your deployed domain (`https://<project-id>.web.app/*`).
   - **Set a Billing Alert** (e.g. \$5/month) even if staying on the free Spark tier.
8. **Build Desktop Installers for Testers (Windows & macOS):**
   - With `.env` present, run:
     - Windows: `npx electron-builder --win nsis --publish never`
     - macOS: `npm run electron:build:mac`
   - Testers can choose **100% Local Mode** OR sign in to **Orbit Cloud (Real-Time E2EE)** to sync seamlessly between their Web App and Windows/macOS Desktop app.
