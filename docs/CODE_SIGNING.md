# Desktop Code Signing & Notarization Setup

Orbit Hub's GitHub Actions release workflow (`.github/workflows/release.yml`) is already wired for automatic code signing on both Windows and macOS. When certificates are **not** configured, installers still build cleanly but display Windows SmartScreen / macOS Gatekeeper warnings.

## Windows (NSIS Installer)

1. Obtain a Windows Code Signing certificate (`.pfx` / EV or OV).
2. Base64-encode the `.pfx` file:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx")) | Set-Clipboard
   ```
3. Add these GitHub Repository Secrets (`Settings → Secrets and variables → Actions`):
   - `WIN_CSC_LINK` — Base64 string of the `.pfx` certificate
   - `WIN_CSC_KEY_PASSWORD` — Password for the `.pfx` certificate

## macOS (`.dmg` + Gatekeeper Notarization)

1. Enroll in the Apple Developer Program and export a **Developer ID Application** certificate as `.p12`.
2. Create an app-specific password at https://account.apple.com.
3. Add these GitHub Repository Secrets:
   - `MAC_CSC_LINK` — Base64 string of the `.p12` certificate
   - `MAC_CSC_KEY_PASSWORD` — Password for the `.p12` certificate
   - `APPLE_ID` — Your Apple ID email
   - `APPLE_APP_SPECIFIC_PASSWORD` — App-specific password from step 2
   - `APPLE_TEAM_ID` — 10-character Apple Developer Team ID

Once configured, pushing any `v*` tag automatically signs and publishes trusted installers for both platforms.
