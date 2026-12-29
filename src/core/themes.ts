import type { FontStyleMode, ThemeMode, ThemePaletteId } from './types';

export interface OrbitThemePreset {
  id: ThemePaletteId;
  name: string;
  shortName: string;
  baseMode: ThemeMode;
  recommendedFont: FontStyleMode;
  themeColor: string;
  swatchSidebar: string;
  swatchCanvas: string;
  swatchAccent: string;
  swatchPastel: string;
  hasDarkSidebar: boolean;
  hasDarkTopbar: boolean;
}

export const ORBIT_THEMES: OrbitThemePreset[] = [
  {
    id: 'pine',
    name: 'Pine & Blush',
    shortName: 'Pine',
    baseMode: 'light',
    recommendedFont: 'editorial',
    themeColor: '#FAF7F2',
    swatchSidebar: '#1F4A3C',
    swatchCanvas: '#FAF7F2',
    swatchAccent: '#1F4A3C',
    swatchPastel: '#F6DFE3',
    hasDarkSidebar: true,
    hasDarkTopbar: false,
  },
  {
    id: 'teal',
    name: 'Deep Teal & Mint',
    shortName: 'Teal',
    baseMode: 'light',
    recommendedFont: 'editorial',
    themeColor: '#F6F4EF',
    swatchSidebar: '#123C42',
    swatchCanvas: '#F6F4EF',
    swatchAccent: '#18635E',
    swatchPastel: '#DAF0E6',
    hasDarkSidebar: true,
    hasDarkTopbar: false,
  },
  {
    id: 'espresso',
    name: 'Espresso & Oat',
    shortName: 'Espresso',
    baseMode: 'light',
    recommendedFont: 'jakarta',
    themeColor: '#F6F2EC',
    swatchSidebar: '#231F1E',
    swatchCanvas: '#F6F2EC',
    swatchAccent: '#633F69',
    swatchPastel: '#ECE3EE',
    hasDarkSidebar: true,
    hasDarkTopbar: false,
  },
  {
    id: 'olive',
    name: 'Olive Parchment',
    shortName: 'Olive',
    baseMode: 'light',
    recommendedFont: 'editorial',
    themeColor: '#F5F1E6',
    swatchSidebar: '#EAE4D5',
    swatchCanvas: '#F5F1E6',
    swatchAccent: '#535C32',
    swatchPastel: '#D9E0C8',
    hasDarkSidebar: false,
    hasDarkTopbar: false,
  },
  {
    id: 'indigo',
    name: 'Slate Indigo',
    shortName: 'Indigo',
    baseMode: 'light',
    recommendedFont: 'jakarta',
    themeColor: '#39426C',
    swatchSidebar: '#39426C',
    swatchCanvas: '#EAEDF4',
    swatchAccent: '#39426C',
    swatchPastel: '#E2E7F7',
    hasDarkSidebar: true,
    hasDarkTopbar: true,
  },
  {
    id: 'navy',
    name: 'Coastal Navy',
    shortName: 'Navy',
    baseMode: 'light',
    recommendedFont: 'jakarta',
    themeColor: '#152C52',
    swatchSidebar: '#152C52',
    swatchCanvas: '#EEF3F9',
    swatchAccent: '#1F447C',
    swatchPastel: '#E3EDF9',
    hasDarkSidebar: true,
    hasDarkTopbar: true,
  },
  {
    id: 'stone',
    name: 'Warm Stone',
    shortName: 'Stone',
    baseMode: 'light',
    recommendedFont: 'editorial',
    themeColor: '#F7F6F3',
    swatchSidebar: '#EFECE6',
    swatchCanvas: '#F7F6F3',
    swatchAccent: '#262522',
    swatchPastel: '#EDF3EC',
    hasDarkSidebar: false,
    hasDarkTopbar: false,
  },
  {
    id: 'nordic',
    name: 'Nordic Ice',
    shortName: 'Nordic',
    baseMode: 'light',
    recommendedFont: 'jakarta',
    themeColor: '#F3F7FA',
    swatchSidebar: '#E9F0F5',
    swatchCanvas: '#F3F7FA',
    swatchAccent: '#0F5288',
    swatchPastel: '#E5F0FA',
    hasDarkSidebar: false,
    hasDarkTopbar: false,
  },
  {
    id: 'obsidian',
    name: 'Midnight Emerald',
    shortName: 'Midnight',
    baseMode: 'dark',
    recommendedFont: 'jakarta',
    themeColor: '#0B0F14',
    swatchSidebar: '#080B0F',
    swatchCanvas: '#0B0F14',
    swatchAccent: '#10B981',
    swatchPastel: '#0E241E',
    hasDarkSidebar: true,
    hasDarkTopbar: true,
  },
  {
    id: 'jarvis',
    name: 'Stark JARVIS HUD',
    shortName: 'JARVIS',
    baseMode: 'jarvis',
    recommendedFont: 'mono',
    themeColor: '#020813',
    swatchSidebar: '#030B18',
    swatchCanvas: '#020813',
    swatchAccent: '#22D3EE',
    swatchPastel: '#072235',
    hasDarkSidebar: true,
    hasDarkTopbar: true,
  },
];

export function isThemePaletteId(val: unknown): val is ThemePaletteId {
  return typeof val === 'string' && ORBIT_THEMES.some((t) => t.id === val);
}

export function getThemePreset(id: ThemePaletteId): OrbitThemePreset {
  return ORBIT_THEMES.find((t) => t.id === id) || ORBIT_THEMES[8];
}

export function defaultPaletteForMode(mode: ThemeMode, lastLightPalette: ThemePaletteId = 'pine'): ThemePaletteId {
  if (mode === 'jarvis') return 'jarvis';
  if (mode === 'dark') return 'obsidian';
  const preset = getThemePreset(lastLightPalette);
  return preset.baseMode === 'light' ? preset.id : 'pine';
}

export interface ThemeSceneMeta {
  sceneUrl: string;
  sceneLabel: string;
  liveLabel: string;
  bgPos: string;
  isDarkBanner: boolean;
  heroInk: string;
  heroMuted: string;
  heroScrim: string;
  heroScrimMob: string;
  wxBg: string;
  wxBorder: string;
  bannerBorder: string;
  orbPrimary: string;
  orbSecondary: string;
  orbCoreBg: string;
  ambientOpacity: number;
  ambientFade: string;
  glassSurface: string;
}

export const THEME_SCENES: Record<ThemePaletteId, ThemeSceneMeta> = {
  pine: {
    sceneUrl: './themes/pine.webp',
    sceneLabel: 'Serenity Forest',
    liveLabel: 'Breeze & blush petals',
    bgPos: 'center 76%',
    isDarkBanner: false,
    heroInk: '#1C2B25',
    heroMuted: '#3E534A',
    heroScrim: 'linear-gradient(90deg, rgba(250,247,242,0.92) 0%, rgba(250,247,242,0.52) 40%, rgba(250,247,242,0.02) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(250,247,242,0.93) 0%, rgba(250,247,242,0.74) 56%, rgba(250,247,242,0.18) 100%)',
    wxBg: 'rgba(255,255,255,0.74)',
    wxBorder: 'rgba(28,43,37,0.18)',
    bannerBorder: 'rgba(28,43,37,0.14)',
    orbPrimary: '#10B981',
    orbSecondary: '#34D399',
    orbCoreBg: '#183B30',
    ambientOpacity: 0.42,
    ambientFade: 'linear-gradient(180deg, rgba(250,247,242,0.38) 0%, rgba(250,247,242,0.72) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.84)',
  },
  teal: {
    sceneUrl: './themes/teal.webp',
    sceneLabel: 'Zen Koi Pond',
    liveLabel: 'Pond ripples & sparkles',
    bgPos: 'center 68%',
    isDarkBanner: false,
    heroInk: '#122A2E',
    heroMuted: '#345358',
    heroScrim: 'linear-gradient(90deg, rgba(246,244,239,0.92) 0%, rgba(246,244,239,0.46) 38%, rgba(246,244,239,0.04) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(246,244,239,0.93) 0%, rgba(246,244,239,0.74) 54%, rgba(246,244,239,0.18) 100%)',
    wxBg: 'rgba(255,255,255,0.76)',
    wxBorder: 'rgba(21,42,46,0.18)',
    bannerBorder: 'rgba(21,42,46,0.14)',
    orbPrimary: '#14B8A6',
    orbSecondary: '#5EEAD4',
    orbCoreBg: '#123C42',
    ambientOpacity: 0.42,
    ambientFade: 'linear-gradient(180deg, rgba(246,244,239,0.38) 0%, rgba(246,244,239,0.72) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.84)',
  },
  espresso: {
    sceneUrl: './themes/espresso.webp',
    sceneLabel: 'Desert Dunes Dusk',
    liveLabel: 'Dusk dust & moon glow',
    bgPos: 'center 28%',
    isDarkBanner: true,
    heroInk: '#FBF7F2',
    heroMuted: 'rgba(251,247,242,0.84)',
    heroScrim: 'linear-gradient(90deg, rgba(35,31,30,0.88) 0%, rgba(35,31,30,0.56) 46%, rgba(35,31,30,0.12) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(35,31,30,0.88) 0%, rgba(35,31,30,0.70) 56%, rgba(35,31,30,0.26) 100%)',
    wxBg: 'rgba(255,255,255,0.15)',
    wxBorder: 'rgba(255,255,255,0.26)',
    bannerBorder: 'rgba(35,31,30,0.26)',
    orbPrimary: '#EBD4F1',
    orbSecondary: '#D8B4FE',
    orbCoreBg: '#2D2625',
    ambientOpacity: 0.36,
    ambientFade: 'linear-gradient(180deg, rgba(246,242,236,0.44) 0%, rgba(246,242,236,0.76) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.86)',
  },
  olive: {
    sceneUrl: './themes/olive.webp',
    sceneLabel: 'Morning Mountain Meadow',
    liveLabel: 'Sunbeams & pollen',
    bgPos: 'center 58%',
    isDarkBanner: false,
    heroInk: '#25241C',
    heroMuted: '#454234',
    heroScrim: 'linear-gradient(90deg, rgba(245,241,230,0.94) 0%, rgba(245,241,230,0.48) 40%, rgba(245,241,230,0.08) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(245,241,230,0.94) 0%, rgba(245,241,230,0.76) 56%, rgba(245,241,230,0.22) 100%)',
    wxBg: 'rgba(252,250,245,0.78)',
    wxBorder: 'rgba(40,39,31,0.18)',
    bannerBorder: 'rgba(40,39,31,0.16)',
    orbPrimary: '#84A94B',
    orbSecondary: '#D9B45F',
    orbCoreBg: '#3A4225',
    ambientOpacity: 0.38,
    ambientFade: 'linear-gradient(180deg, rgba(245,241,230,0.42) 0%, rgba(245,241,230,0.74) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(252,250,245,0.86)',
  },
  indigo: {
    sceneUrl: './themes/indigo.webp',
    sceneLabel: 'Winter Village Twilight',
    liveLabel: 'Soft snowfall',
    bgPos: 'center 82%',
    isDarkBanner: true,
    heroInk: '#FFFFFF',
    heroMuted: 'rgba(241,245,255,0.86)',
    heroScrim: 'linear-gradient(90deg, rgba(42,49,88,0.86) 0%, rgba(42,49,88,0.54) 46%, rgba(42,49,88,0.12) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(42,49,88,0.88) 0%, rgba(42,49,88,0.68) 56%, rgba(42,49,88,0.24) 100%)',
    wxBg: 'rgba(255,255,255,0.16)',
    wxBorder: 'rgba(255,255,255,0.28)',
    bannerBorder: 'rgba(57,66,108,0.32)',
    orbPrimary: '#818CF8',
    orbSecondary: '#A5B4FC',
    orbCoreBg: '#2B3459',
    ambientOpacity: 0.36,
    ambientFade: 'linear-gradient(180deg, rgba(234,237,244,0.44) 0%, rgba(234,237,244,0.76) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.86)',
  },
  navy: {
    sceneUrl: './themes/navy.webp',
    sceneLabel: 'Twilight Botanical Valley',
    liveLabel: 'Lantern sway & mist',
    bgPos: 'center 16%',
    isDarkBanner: true,
    heroInk: '#FFFFFF',
    heroMuted: 'rgba(232,242,255,0.86)',
    heroScrim: 'linear-gradient(90deg, rgba(19,39,68,0.88) 0%, rgba(19,39,68,0.54) 46%, rgba(19,39,68,0.08) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(19,39,68,0.90) 0%, rgba(19,39,68,0.70) 56%, rgba(19,39,68,0.22) 100%)',
    wxBg: 'rgba(255,255,255,0.16)',
    wxBorder: 'rgba(255,255,255,0.28)',
    bannerBorder: 'rgba(21,44,82,0.34)',
    orbPrimary: '#38BDF8',
    orbSecondary: '#60A5FA',
    orbCoreBg: '#152C52',
    ambientOpacity: 0.36,
    ambientFade: 'linear-gradient(180deg, rgba(238,243,249,0.44) 0%, rgba(238,243,249,0.76) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.86)',
  },
  stone: {
    sceneUrl: './themes/stone.webp',
    sceneLabel: 'Dawn Hills',
    liveLabel: 'Calm dawn motes',
    bgPos: 'center 82%',
    isDarkBanner: false,
    heroInk: '#262522',
    heroMuted: '#53514B',
    heroScrim: 'linear-gradient(90deg, rgba(247,246,243,0.92) 0%, rgba(247,246,243,0.46) 38%, rgba(247,246,243,0.06) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(247,246,243,0.94) 0%, rgba(247,246,243,0.76) 55%, rgba(247,246,243,0.20) 100%)',
    wxBg: 'rgba(255,255,255,0.76)',
    wxBorder: 'rgba(38,37,34,0.16)',
    bannerBorder: '#CFCAC0',
    orbPrimary: '#78716C',
    orbSecondary: '#10B981',
    orbCoreBg: '#2F2E2A',
    ambientOpacity: 0.4,
    ambientFade: 'linear-gradient(180deg, rgba(247,246,243,0.40) 0%, rgba(247,246,243,0.72) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.86)',
  },
  nordic: {
    sceneUrl: './themes/nordic.webp',
    sceneLabel: 'Underwater Coral Reef',
    liveLabel: 'Reef bubbles & rays',
    bgPos: 'center 70%',
    isDarkBanner: false,
    heroInk: '#0B253A',
    heroMuted: '#2B4E68',
    heroScrim: 'linear-gradient(90deg, rgba(243,247,250,0.92) 0%, rgba(243,247,250,0.46) 38%, rgba(243,247,250,0.08) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(243,247,250,0.94) 0%, rgba(243,247,250,0.76) 54%, rgba(243,247,250,0.20) 100%)',
    wxBg: 'rgba(255,255,255,0.78)',
    wxBorder: 'rgba(15,23,42,0.16)',
    bannerBorder: 'rgba(15,82,136,0.18)',
    orbPrimary: '#0EA5E9',
    orbSecondary: '#2DD4BF',
    orbCoreBg: '#0F3557',
    ambientOpacity: 0.4,
    ambientFade: 'linear-gradient(180deg, rgba(243,247,250,0.40) 0%, rgba(243,247,250,0.72) 52%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(255,255,255,0.84)',
  },
  obsidian: {
    sceneUrl: './themes/obsidian.webp',
    sceneLabel: 'Twilight Fireflies',
    liveLabel: 'Emerald fireflies',
    bgPos: 'center 62%',
    isDarkBanner: true,
    heroInk: '#F1F5F9',
    heroMuted: 'rgba(226,232,240,0.82)',
    heroScrim: 'linear-gradient(90deg, rgba(11,15,20,0.88) 0%, rgba(11,15,20,0.50) 46%, rgba(11,15,20,0.08) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(11,15,20,0.88) 0%, rgba(11,15,20,0.68) 55%, rgba(11,15,20,0.22) 100%)',
    wxBg: 'rgba(18,24,33,0.72)',
    wxBorder: 'rgba(255,255,255,0.20)',
    bannerBorder: 'rgba(16,185,129,0.28)',
    orbPrimary: '#10B981',
    orbSecondary: '#22D3EE',
    orbCoreBg: '#0D1E1B',
    ambientOpacity: 0.46,
    ambientFade: 'linear-gradient(180deg, rgba(11,15,20,0.42) 0%, rgba(11,15,20,0.74) 48%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(18,24,33,0.78)',
  },
  jarvis: {
    sceneUrl: './themes/jarvis.webp',
    sceneLabel: 'Orbital Horizon',
    liveLabel: 'Orbital sweep & telemetry',
    bgPos: 'center 80%',
    isDarkBanner: true,
    heroInk: '#E0F2FE',
    heroMuted: '#7DD3FC',
    heroScrim: 'linear-gradient(90deg, rgba(2,8,19,0.88) 0%, rgba(2,8,19,0.48) 48%, rgba(2,8,19,0.08) 100%)',
    heroScrimMob: 'linear-gradient(90deg, rgba(2,8,19,0.88) 0%, rgba(2,8,19,0.66) 55%, rgba(2,8,19,0.22) 100%)',
    wxBg: 'rgba(6,19,38,0.74)',
    wxBorder: 'rgba(34,211,238,0.38)',
    bannerBorder: 'rgba(34,211,238,0.36)',
    orbPrimary: '#22D3EE',
    orbSecondary: '#38BDF8',
    orbCoreBg: '#041428',
    ambientOpacity: 0.48,
    ambientFade: 'linear-gradient(180deg, rgba(2,8,19,0.40) 0%, rgba(2,8,19,0.74) 48%, var(--orbit-bg) 100%)',
    glassSurface: 'rgba(6,19,38,0.80)',
  },
};

export function getThemeScene(id: ThemePaletteId): ThemeSceneMeta {
  return THEME_SCENES[id] || THEME_SCENES.obsidian;
}
