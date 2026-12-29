/**
 * Orbit Hub Central Design System Tokens
 * Single source of truth for typography, spacing, radii, breakpoints,
 * elevation, touch targets, and semantic surface contracts across
 * Mobile, Web, Desktop (Electron), and PWA.
 *
 * Theme color values live in `src/core/themes.ts` + CSS custom properties in `src/index.css`.
 */

export { ORBIT_THEMES, getThemePreset, defaultPaletteForMode, isThemePaletteId } from './themes';
export type { OrbitThemePreset } from './themes';

export const TYPE_SCALE = {
  pageTitle: { desktop: '1.125rem', mobile: '1.0625rem', weight: 700, lineHeight: 1.2 },
  sectionTitle: { desktop: '0.875rem', mobile: '0.875rem', weight: 700, lineHeight: 1.3 },
  kpiValue: { desktop: '1.5rem', mobile: '1.125rem', weight: 700, lineHeight: 1.15 },
  body: { desktop: '0.8125rem', mobile: '0.8125rem', weight: 400, lineHeight: 1.5 },
  label: { desktop: '0.75rem', mobile: '0.75rem', weight: 600, lineHeight: 1.35 },
  meta: { desktop: '0.6875rem', mobile: '0.6875rem', weight: 500, lineHeight: 1.3 },
  microFloorPx: 9.5,
} as const;

export const FONT_STACKS = {
  sans: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  editorialHeading: "'Newsreader', Georgia, serif",
  numeralLining: "'Plus Jakarta Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif",
  mono: "'JetBrains Mono', 'Cascadia Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

export const SPACING_SCALE = {
  pagePadXMobile: '0.875rem', // 14px
  pagePadXDesktop: '1.5rem', // 24px
  pagePadYMobile: '1rem', // 16px
  pagePadYDesktop: '1.25rem', // 20px
  sectionGap: '1.25rem', // 20px
  cardPadMobile: '0.875rem', // 14px
  cardPadDesktop: '1rem', // 16px
  controlGap: '0.5rem', // 8px
  mobileDockClearance: '9rem', // 144px clears floating island dock + FAB
} as const;

export const RADIUS_SCALE = {
  card: '1rem', // rounded-2xl (16px)
  modal: '1rem', // rounded-2xl (16px)
  control: '0.75rem', // rounded-xl (12px)
  input: '0.75rem', // rounded-xl (12px)
  chip: '0.5rem', // rounded-lg (8px)
  pill: '9999px', // rounded-full
} as const;

export const TOUCH_TARGETS = {
  minInteractivePx: 40,
  primaryMobilePx: 44,
  dockItemMinPx: 48,
  fabPx: 56,
} as const;

export const BREAKPOINTS = {
  mobileSmall: 360,
  mobile: 390,
  tablet: 768,
  desktopMin: 960, // Electron BrowserWindow minWidth
  laptop: 1024,
  desktop: 1366,
  desktopWide: 1440,
  fullHd: 1920,
} as const;

export const MOTION_TOKENS = {
  easeOut: 'cubic-bezier(0.23, 1, 0.32, 1)',
  easeDrawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
  tapDurationMs: 140,
  popoverDurationMs: 170,
  viewEnterMs: 200,
  sheetEnterMs: 250,
} as const;

/** Shared Tailwind class presets for consistent controls across micro-apps. */
export const UI_CLASSES = {
  card: 'rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4',
  surfaceSubtle: 'rounded-xl bg-orbit-bg border border-white/8',
  btnPrimary:
    'orbit-tap orbit-accent-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3.5 py-2 sm:py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition cursor-pointer whitespace-nowrap',
  btnSecondary:
    'orbit-tap inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 py-2 sm:py-1.5 rounded-xl bg-orbit-card border border-white/10 hover:border-white/20 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap',
  input:
    'w-full min-h-[40px] sm:min-h-[36px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none',
  select:
    'min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:border-emerald-500/60 focus:outline-none cursor-pointer',
} as const;
