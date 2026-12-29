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
