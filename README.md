# Orbit Hub

[![Version](https://img.shields.io/badge/version-v3.31.1-10B981)](https://github.com/MRVKY220895/Orbit-Hub/releases)
[![CI](https://github.com/MRVKY220895/Orbit-Hub/actions/workflows/e2e.yml/badge.svg)](https://github.com/MRVKY220895/Orbit-Hub/actions/workflows/e2e.yml)
[![Platform](https://img.shields.io/badge/platform-Web%20PWA%20%7C%20Windows%20%7C%20macOS-0E7490)](https://orbit-hub-66a1c.web.app)
[![Privacy](https://img.shields.io/badge/encryption-AES--256--GCM%20Zero--Knowledge-6366F1)](#security--privacy)

**Orbit Hub** is a privacy-first, modular personal OS that brings finances, daily planning, habits, travel, utilities, retro games, and community feedback into one calm workspace.

Run it **100% locally** with zero login and zero cloud — or enable optional **real-time cross-device sync** across **Web PWA, Windows, and macOS** encrypted client-side with zero-knowledge **AES-256-GCM**. Built to run on **$0/month infrastructure** (Firebase Spark free tier).

---

## Live Links & Downloads

| Target | Link |
| :--- | :--- |
| **Web App (PWA — zero install)** | https://orbit-hub-66a1c.web.app |
| **Windows / macOS Releases** | https://github.com/MRVKY220895/Orbit-Hub/releases |
| **Source Code** | https://github.com/MRVKY220895/Orbit-Hub |
| **Support / Coffee Fund** | https://buymeacoffee.com/vickykalamg |

> **Desktop installer note:** Windows (`.exe`) and macOS (`.dmg`) installers are currently **unsigned** (no paid EV/OV or Apple Developer ID certificates configured yet). SmartScreen or Gatekeeper may show a one-time warning on first launch. You can review the code-signing setup in [`docs/CODE_SIGNING.md`](docs/CODE_SIGNING.md) or use the Web App immediately with zero install.

---

## What's Inside (6 Micro-Apps)

### 1. Finances
- **Overview & Analytics**: net balance, income vs spend, interactive micro-charts (bar/pie toggle), spending categories, and unused-envelope filter.
- **Accounts & Ledger**: multi-account balances, transfers, fast entry, search, filters, and exact CSV import/export round-trip.
- **Payday Plan**: salary pool allocation, envelopes, runbook checklist, and UPI daily-limit optimizer.
- **Budgets, Goals & Recurring Bills**: monthly plans, savings targets, cycle-splitting bills, and installment repayments.
- **Subscriptions, Home Staff & Invoices**: persistent staff profiles with month-by-month attendance/leave tracking, automatic prorated salary math, recurring subscriptions, client directory, and printable HTML/PDF invoice creator (`PAN`, `GSTIN`, serial numbering, bank/UPI details).
- **Wealth, Loans & Insurances**: assets, SIPs, loan EMI amortization schedules, insurance policies, document vault, and payment/expiry reminders.
- **Splits**: group expenses, equal/exact/percentage splits, contacts, settlement suggestions, and copyable text snapshots.
- **Multi-Currency**: dynamic formatting synced with profile currency (`INR`, `USD`, `EUR`, `GBP`, `AED`, `SGD`, `JPY`, `CAD`, `AUD`).

### 2. Life Desk
- **Calendar & Reminders**: recurring events, bulk festival import/export (template CSV/JSON), image attachments, completed-event styling, and synced deadlines from other modules.
- **Home & Shop**: grocery/pantry tracker (list view default, template upload/export, checkout straight to Finances), multi-member wishlist with URL previews, recipes with step-by-step **Cook Mode**, and reusable row-based checklists.
- **Watchlist & Daily Journal**: movies/shows tracking powered by optional TMDB search/posters, half-star ratings, reviews, and shareable dark cards.
- **Personal Vault**: passphrase-protected vault for sensitive notes and documents.
- **Focus & Utilities**: animated sand-timer **Pomodoro** (keeps running across tabs) and **Mouse Wiggler / Keep-Awake** (including a CSP-safe pop-out mini window on Web).

### 3. Habits & Fitness
- Daily habit streaks, gym workout logs, and running tracker with progress dashboards.

### 4. Planner
- Trip dashboards, day-by-day itineraries, stays, transport, maps/visited tracking, estimated vs actual budgets, split settlements, and **Excel / PDF export**.
- Event Planner with budgets, vendors, and timeline syncing.

### 5. Arcade
- 4 built-in mini games for quick breaks: **Snake**, **Tetris**, **2048**, and **Memory Match**.

### 6. Community
- Live **Discussion Threads**, **Bug Reports & Feature Roadmap**, upvotes, subcollection comments, release scheduling, and role-based moderation (Primary Admin, Moderators, Members).

---

## Cross-App Connections & UX Polish
- **Automatic Calendar Sync**: insurances, recurring bills, SIP debits, loan EMIs, subscriptions, staff paydays, unpaid invoices, goals, trips, and events sync into Calendar & Reminders.
- **One-Click Expense & Goal Links**: grocery checkout logs directly to Finances; wishlist items can spin up savings goals.
- **Command Palette (`Ctrl+K`)** for instant jumping & search across modules and transactions.
- **Privacy Blur (`Ctrl+Shift+L`)** blurs monetary figures across the UI in public spaces.
- **Custom Tab Ordering**, **expandable/pinnable sidebar**, **Dark & Light themes** powered by semantic CSS-variable tokens (`orbit-bg`, `orbit-card`, `orbit-sidebar`), and a transparent frosted **first-login walkthrough**.
- **In-App Dialogs & Diagnostics**: zero native `alert()`/`confirm()`/`prompt()` dialogs, bounded non-fatal diagnostic ring buffer, React `ErrorBoundary`, and PWA Service Worker update prompt.

---

## Security & Privacy

| Layer | Implementation |
| :--- | :--- |
| **Local-First Storage** | All data lives in browser/Electron IndexedDB (`orbit_hub_db`) isolated per profile. Zero cloud calls in Local Mode. |
| **Zero-Knowledge E2EE** | Optional cloud sync encrypts payloads client-side with **AES-256-GCM** + **PBKDF2-SHA256 (310,000 iterations)** using a Sync Passphrase held **only in RAM**. Firestore only stores ciphertext. |
| **Free-Tier Chunking** | Encrypted snapshots larger than `600 KB` are automatically split into `550 KB` Firestore documents under `/users/{uid}/orbitChunks/*` — no paid Cloud Storage required. |
| **Per-Module Delta Sync** | Edits push only the changed micro-app (`mod_*`), applying `workspace_snapshot` first and deltas oldest→newest with zero-data-loss guards. |
| **Firestore Security Rules** | [`firestore.rules`](firestore.rules) enforces default-deny, strict verified-owner per-UID isolation (`get` + `list`), encrypted blob schema checks, role-checked community comments, and primary-owner-only role grants. |
| **Web App Check** | Optional Google Cloud **Fraud Defense (reCAPTCHA Enterprise)** or reCAPTCHA v3 activates automatically on Web `http(s)` origins (skipped on Electron `file://` so Desktop is never blocked). |
| **Hardening** | Strict Content Security Policy (`firebase.json` + `index.html`), `escapeHtml()` sanitization for printable invoices, isolated non-Admin default profile role, and `dompurify`. |

> **Important:** The deployed `firestore.rules` are verified against the Firebase Emulator in CI (`403` cross-user isolation checks included). Always review security rules and restrict your Google Cloud Browser API key to only the 5 client APIs Orbit Hub uses (`Identity Toolkit`, `Token Service`, `Cloud Firestore`, `Firebase App Check`, `Firebase Installations`).

---

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Recharts
- **Desktop**: Electron 36, `electron-builder` (NSIS Windows, DMG/ZIP macOS)
- **Storage & Sync**: IndexedDB (`idb`), Firebase 13 (Auth, Firestore, lazy App Check), Web Crypto API, optional Google Drive OAuth & Local Folder sync
- **Media & Docs**: `pdfjs-dist`, `dompurify`, Canvas image compression
- **Testing & CI**: Vitest, Playwright (real Chrome + Firebase Auth/Firestore Emulator), GitHub Actions

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js 22+** and `npm`
- **Java 21+** *(only required if running the local Firebase Emulator E2E suite)*

### 1. Install dependencies
```bash
npm install
```

### 2. Optional `.env` configuration
Orbit Hub runs out of the box in **100% Local Mode** with no `.env`. To connect your own Firebase project, TMDB metadata search, or Web App Check, create a `.env` file in the repo root (never commit `.env`):

```env
# Firebase (optional — enables Orbit Cloud sync & Community)
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000
VITE_FIREBASE_APP_ID=1:000000000000:web:xxxxxxxx

# Optional Firebase App Check (Web http/https only; skipped in Electron desktop)
VITE_FIREBASE_APPCHECK_SITE_KEY=your_recaptcha_site_key
# Set to 'enterprise' for Google Cloud Fraud Defense / reCAPTCHA Enterprise (omit for v3)
VITE_FIREBASE_APPCHECK_PROVIDER=enterprise

# Optional TMDB API key (enables poster/metadata search in Watchlist)
VITE_TMDB_API_KEY=your_tmdb_v3_api_key
```

### 3. Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server (`--host` for LAN testing) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the built `dist/` bundle |
| `npm test` | Run Vitest unit tests (`src/core/__tests__/core.test.ts`) |
| `npm run test:e2e` | Run Playwright real-Chrome E2E tests (`tests/e2e/orbit.spec.ts`) |
| `npm run test:e2e:emulator` | Run authenticated CRUD + zero-knowledge Firestore Emulator E2E (`tests/e2e/emulator-sync.spec.ts`) |
| `npm run electron:dev` | Run Vite + Electron desktop app in dev mode |
| `npm run electron:start` | Launch Electron against existing `dist/` build |
| `npm run electron:build` | Build Web + Windows installer (NSIS & portable) in `release/` |
| `npm run electron:build:mac` | Build Web + macOS `.dmg` & `.zip` in `release/` |

### Running the Firebase Emulator E2E Locally
```powershell
$env:VITE_USE_FIREBASE_EMULATOR='true'
npm run build
npx -y firebase-tools@14.27.0 emulators:exec --only auth,firestore --project orbit-hub-66a1c "npm run test:e2e:emulator"
```
Remember to unset `VITE_USE_FIREBASE_EMULATOR` and run a clean `npm run build` before deploying Hosting or building desktop installers.

---

## Deploying

### Firebase Hosting & Firestore Rules
```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting,firestore:rules --project <your-project-id>
```

### GitHub Actions CI/CD
- **CI (`.github/workflows/e2e.yml`)**: runs on pushes to `main` and pull requests — unit tests, real-Chrome E2E, and authenticated Firebase Auth + Firestore Emulator sync & `403` isolation tests.
- **Releases (`.github/workflows/release.yml`)**: triggered by `v*` tags — runs tests, builds Windows `.exe` and macOS `.dmg` installers using repository secrets (`VITE_FIREBASE_*`, `VITE_TMDB_API_KEY`, optional `WIN_CSC_*` / `MAC_CSC_*` / `APPLE_*`), and attaches assets to the GitHub Release.

---

## Sync Options
1. **Orbit Cloud (Recommended)**: Firebase Auth (email-verified) + zero-knowledge AES-256-GCM encrypted Firestore sync with automatic per-module deltas and chunking.
2. **Local Folder Backup**: Write/sync a portable JSON backup snapshot (`orbit-hub-database.json`) inside a chosen folder on Windows/macOS.
3. **Google Drive Sync (Optional)**: Connect your own OAuth Client ID (`http://127.0.0.1:42813/oauth/callback` for Desktop) to back up JSON directly to Google Drive.

---

## Project Structure
```text
├── build/                 # App icons (icon.ico, icon.icns, icon.png) & NSIS script
├── docs/                  # Code-signing & notarization guide
├── electron/              # Electron main & preload scripts
├── public/                # PWA manifest, service worker (sw.js), CSP-safe keep-awake mini popup
├── src/
│   ├── core/              # DB, E2EE crypto, Firebase config/sync, RBAC, currency, diagnostics, registry
│   ├── shell/             # AppShell, HubHome, SyncModal, ProfileModal, walkthrough, ErrorBoundary, dialogs
│   └── micro-apps/        # arcade, community, finance, habits, tasks, travel
├── tests/e2e/             # Real-browser Playwright & Firebase Emulator sync specs
├── .github/workflows/     # e2e.yml (CI) & release.yml (Windows + macOS installers)
├── firebase.json          # Hosting headers/CSP, rewrites & local emulator ports
└── firestore.rules        # Zero-leak per-UID & community RBAC security rules
```

## Adding a New Micro-App
1. Create `src/micro-apps/<your-app>/`.
2. Persist per-profile state with `loadMicroAppData(profileId, '<your-app>')` and `saveMicroAppData(profileId, '<your-app>', data)` from `src/core/db.ts`.
3. Register it in `src/core/registry.ts` — it automatically appears in the sidebar dock, Hub launcher, Command Palette, and encrypted sync.

---

## Creator & Support
Built by **Vignesh R**.

- Found a bug or want a feature? Use the built-in **Community** tab or open a GitHub Issue.
- Saved you a spreadsheet (or a weekend)? [Buy Me a Coffee](https://buymeacoffee.com/vickykalamg).
