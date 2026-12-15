# Orbit — Personal Micro-App Hub (Windows Desktop + Android PWA)

Orbit is a modular Windows Desktop & Android PWA hub where you can plug in multiple personal micro-apps backed by a single **Google Drive** JSON database (`orbit-hub-database.json`) with offline-first IndexedDB storage and conflict-free per-record sync.

## Included Micro-App #1: Finances
- **Pre-loaded with your CSV export** (`public/seed-finance.csv` — 1,003 transactions, 7 accounts, 41 categories)
- **Exact CSV Round-Trip**: Import & export in the exact `"TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES"` template format (including multiline notes and `Source->Dest` transfers)
- **5 Views**: Overview, Searchable Ledger, Multi-Account Balances, Monthly Budgets & Recurring Bills, and Interactive Analytics
- **Fast Entry**: Press `N` on Windows Desktop or tap the `+` FAB on Android

## Run Locally

### Windows Desktop App (Electron)
```powershell
npm run electron:dev
```

### Build Windows Installer (`.exe`)
```powershell
npm run electron:build
```
Installers will be generated in `release/`.

### Android PWA (Mobile)
1. Deploy `dist/` (from `npm run build`) to any free HTTPS static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages).
2. Open the URL in **Chrome on Android** → tap **⋮ → Add to Home screen / Install app**.
3. Both your Windows `.exe` and Android app will sync through the exact same Google Drive file.

## Google Drive Sync Setup (One-Time, Free)
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **Google Drive API**.
3. Under **OAuth consent screen**, choose *External* and add your Gmail address as a Test User.
4. Under **Credentials → Create Credentials → OAuth Client ID → Web application**:
   - **Authorized JavaScript origins**: add `http://localhost:5173` and your hosted Android PWA URL (e.g. `https://your-orbit.vercel.app`)
   - **Authorized redirect URIs**: add `http://127.0.0.1:42813/oauth/callback` (used by the Windows Electron desktop app)
5. Copy the **Client ID**, open **Orbit → Connect Drive**, paste it, and click **Connect Google Drive & Sync**.

## Adding Future Micro-Apps
1. Create a new folder under `src/micro-apps/<your-app>/`.
2. Use `loadMicroAppData('<your-app>')` and `saveMicroAppData('<your-app>', data)` from `src/core/db.ts`.
3. Register the micro-app in `src/core/registry.ts` — it will automatically appear in the Desktop Dock, Mobile Nav, Hub Launcher, and sync to Google Drive!
