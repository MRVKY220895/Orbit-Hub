# Orbit Hub — DESIGN.md

> Single source of truth for Orbit Hub visual design across **Web, PWA, Windows/macOS Desktop, and Mobile**. Read this file before modifying or adding any UI screen or component.

---

## 1. Visual Direction & Mood

- **Style:** Calm, flat, local-first personal workspace (`Pine & Blush` light editorial default, `Midnight Emerald` dark, `Stark JARVIS HUD` sci-fi dark, plus 7 curated light palettes).
- **Color ratio (60 / 30 / 10):** 60% calm canvas (`--orbit-bg`), 30% elevated card surfaces (`--orbit-card`), 10% single accent (`#10B981` emerald on dark/light, `#22D3EE` cyan on JARVIS) reserved for the primary action and active state.
- **No decorative slop:** No rainbow header gradients, no glowing purple blobs, no fake urgency badges (`NEW`, `HOT`, `LIVE`), and no nested boxes inside boxes unless they carry distinct hierarchy or interaction.
- **Home Screen exception:** The user-approved `Full Ambient + Live 60fps` Home Screen keeps its subtle theme diorama backdrop (`public/themes/*.webp`) with `LiveSceneCanvas` (`prefers-reduced-motion` safe + Pause/Play toggle) and floating `OrbisCoreOrb`.

---

## 2. Color System (10 Themes)

Every component must consume CSS variables (`--orbit-bg`, `--orbit-sidebar`, `--orbit-card`, `--orbit-border`, `--orbit-text`, `--orbit-muted`) or palette-aware utility classes. Do **not** invent new arbitrary hex shades.

| Palette ID | Name | Mode | Sidebar | Canvas | Accent | Recommended Font |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `pine` | Pine & Blush | light | `#1F4A3C` | `#FAF7F2` | `#1F4A3C` | `editorial` |
| `teal` | Deep Teal & Mint | light | `#123C42` | `#F6F4EF` | `#18635E` | `editorial` |
| `espresso` | Espresso & Oat | light | `#231F1E` | `#F6F2EC` | `#633F69` | `jakarta` |
| `olive` | Olive Parchment | light | `#EAE4D5` | `#F5F1E6` | `#535C32` | `editorial` |
| `indigo` | Slate Indigo | light | `#39426C` | `#EAEDF4` | `#39426C` | `jakarta` |
| `navy` | Coastal Navy | light | `#152C52` | `#EEF3F9` | `#1F447C` | `jakarta` |
| `stone` | Warm Stone | light | `#EFECE6` | `#F7F6F3` | `#262522` | `editorial` |
| `nordic` | Nordic Ice | light | `#E9F0F5` | `#F3F7FA` | `#0F5288` | `jakarta` |
| `obsidian` | Midnight Emerald | dark | `#080B0F` | `#0B0F14` | `#10B981` | `jakarta` |
| `jarvis` | Stark JARVIS HUD | jarvis | `#030B18` | `#020813` | `#22D3EE` | `mono` |

### Semantic Status & Contrast
- Minimum **4.5:1** contrast for body and metadata text (`html.dark .text-slate-500` lifted to `#8B9BB0`; `html.jarvis .text-slate-500` lifted to `#7AA8C8`; `html.light .text-slate-400/500` mapped to `#475569`).
- **Primary CTA (Von Restorff):** Emerald solid (`bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold`) or theme primary accent — keep it consistent across every screen.
- **Destructive:** Rose (`bg-rose-500 hover:bg-rose-400 text-white`).
- **Success / Warning / Info:** Emerald / Amber / Cyan-Indigo.

---

## 3. Typography

- **Body (`--font-sans`):** `Plus Jakarta Sans` default (also supports `Inter`, `Outfit`, `DM Sans`, `Manrope`, `Space Grotesk`, `JetBrains Mono`).
- **Headings (`--font-heading`):** `Newsreader` in `editorial` mode; matches body font in all other modes.
- **Numerals (`--font-num`):** Every metric, balance, price, date counter, timer, and percent **must** use `.font-mono-num` or `.tabular-nums` (`lining-nums tabular-nums`, `"lnum" 1, "tnum" 1`) so digits never jiggle or drop below the baseline.
- **User Text Size (`data-text-size`):** `compact` (`14.5px`, scale `0.91`), `default` (`16px`, scale `1`), `large` (`17.5px`, scale `1.1`).
- **Mobile 16px Input Rule:** On viewports `≤ 639px`, every text `<input>`, `<select>`, and `<textarea>` is enforced to `font-size: max(16px, 1em)` centrally in `src/index.css` so iOS Safari and Android WebView never auto-zoom on focus.

---

## 4. Spacing, Corner Radius & Layout

- **4px spacing grid:** Keep labels tight to their fields (`mb-1`), space between fields (`space-y-3` / `gap-3`), generous space between sections (`space-y-4` to `space-y-6`).
- **Nested Corner Radius Law:** `inner radius = outer radius − padding`.
  - Cards: `rounded-2xl` (`16px`) with `p-4` (`16px`) → inner pills/buttons/inputs `rounded-xl` (`12px`) or `rounded-lg` (`8px`).
  - Bottom sheets / dialogs: `rounded-t-3xl sm:rounded-2xl` (`24px` mobile / `16px` desktop).
- **Zero horizontal overflow:** Never allow horizontal scrolling inside mobile cards or sections (`overflow-x-hidden` on containers, `MobileTabDropdown` for 4+ micro-app tabs, max 2 rows if tabs are visible).

---

## 5. Components & Interaction Standards

- **Icons (Zero Emoji Chrome Rule):** Use **`lucide-react`** everywhere in UI chrome (navigation, buttons, badges, statuses, `<option>` labels, inline indicators). Never use Unicode emojis or ad-hoc glyphs (`✓`, `★`, `✎`, `⏱`, `🍽`, `🎬`, `📖`, `✨`, `❓`, `📌`, `🔒`) as UI icons. Plain-text share/export templates copied to WhatsApp or clipboard may keep minimal punctuation if helpful.
- **Modals → Mobile Bottom Sheets:** All non-full-screen modals and dialogs use:
  - Backdrop: `fixed inset-0 ... flex items-end sm:items-center justify-center p-0 sm:p-4`
  - Panel: `w-full ... rounded-t-3xl sm:rounded-2xl max-h-[90dvh]` (plus `pb-safe` / safe bottom padding on mobile)
  - Full-screen lock (`AppLockOverlay`) stays centered.
- **Touch Targets (Fitts's Law):** Every interactive icon button, close button, toggle, and list action on mobile aims for **≥ 40–44px** hit area (`min-w-[40px] min-h-[40px]` / `min-h-[44px]` for primary rows). Never ship tiny plain-text-only actions.
- **No Native Browser Dialogs:** Always use `orbitConfirm`, `orbitAlert`, or `orbitPrompt` from `src/shell/ConfirmDialog.tsx`.
- **Forms & Errors:** Use `inputMode` / `autoComplete` where relevant. Put specific error messages directly underneath the field — never generic "Something went wrong".
- **Empty & Loading States:** Show skeleton shapes (`.orbit-skeleton`) during async loads rather than blank spinners. Empty states explain what goes there and offer one clear primary action.
- **Sign-In / Auth Memory:** Remember last sign-in method (`localStorage.orbitLastSignInMethod`) and display a subtle `Last used` badge so returning users act in one tap.

---

## 6. Motion & Feel-Faster Rules

- **GPU-only, crisp timing:** Animate only `transform` and `opacity`, under `400ms`, respecting `@media (prefers-reduced-motion: reduce)`.
- **0.1s reaction (`.orbit-tap`):** Every primary button reacts immediately on press.
- **Targeted micro-details (not motion everywhere):**
  - `.orbit-shake`: Short horizontal shake (`360ms`) + red border glow on wrong App Lock PIN / Passcode, clearing the field cleanly.
  - `.orbit-icon-pop`: Quick single bounce (`260ms`) when a Copy/Check/Done icon swaps state.
  - Keep `.orbit-orbis-float` on an **inner `<span>`** inside `<button>`, never on the clickable button element itself.

---

## 7. Pre-Ship Three Tests

Before shipping any visual change, verify across **Desktop (`1440×900`)** and **Mobile (`390×844`)** in `Pine`, `Midnight`, and `JARVIS`:

1. **Squint Test:** Blur the screenshot (`blur(8px)`). The page title, primary metric/focus, and single main button must still stand out clearly.
2. **5-Second Test:** A new user can tell what the screen shows and what to tap first within 5 seconds without jargon or fluff badges.
3. **Delete Test:** Remove every decorative pill, gradient, or duplicated caption whose absence wouldn't change what the screen communicates.
