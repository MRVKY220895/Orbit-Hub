import { fetchWithTimeout } from './http';

/**
 * Free, zero-API-key Weather service powered by Open-Meteo (https://open-meteo.com).
 * Caches weather locally in localStorage so Orbit Hub Home loads instantly and works offline.
 */

export interface WeatherLocation {
  name: string;
  admin?: string;
  country?: string;
  lat: number;
  lon: number;
}

export interface WeatherSnapshot {
  location: WeatherLocation;
  tempC: number;
  feelsLikeC: number;
  highC: number;
  lowC: number;
  humidity: number;
  windKmh: number;
  code: number;
  condition: string;
  isDay: boolean;
  fetchedAt: number;
}

const LOC_KEY = 'orbitWeatherLocation_v1';
const CACHE_KEY = 'orbitWeatherCache_v1';
const UNIT_KEY = 'orbitWeatherUnit_v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

export const WEATHER_PRESETS: WeatherLocation[] = [
  { name: 'Chennai', admin: 'Tamil Nadu', country: 'India', lat: 13.0827, lon: 80.2707 },
  { name: 'Bengaluru', admin: 'Karnataka', country: 'India', lat: 12.9716, lon: 77.5946 },
  { name: 'Ooty', admin: 'Tamil Nadu', country: 'India', lat: 11.4102, lon: 76.695 },
  { name: 'Mumbai', admin: 'Maharashtra', country: 'India', lat: 19.076, lon: 72.8777 },
  { name: 'Delhi', admin: 'Delhi', country: 'India', lat: 28.6139, lon: 77.209 },
];

export function mapWmoCode(code: number): string {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly Clear';
  if (code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 85 && code <= 86) return 'Snow Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

export function loadSavedWeatherUnit(): 'C' | 'F' {
  try {
    return localStorage.getItem(UNIT_KEY) === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}

export function saveWeatherUnit(unit: 'C' | 'F'): void {
  try {
    localStorage.setItem(UNIT_KEY, unit);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('orbit-pref-updated', { detail: { key: UNIT_KEY } }));
    }
  } catch {
    // ignore
  }
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  const val = unit === 'F' ? (tempC * 9) / 5 + 32 : tempC;
  return `${Math.round(val)}°${unit}`;
}

export function loadSavedWeatherLocation(): WeatherLocation | null {
  try {
    const raw = localStorage.getItem(LOC_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as WeatherLocation;
    if (typeof p.lat === 'number' && typeof p.lon === 'number' && typeof p.name === 'string') {
      return p;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveWeatherLocation(loc: WeatherLocation): void {
  try {
    localStorage.setItem(LOC_KEY, JSON.stringify(loc));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('orbit-pref-updated', { detail: { key: LOC_KEY } }));
    }
  } catch {
    // ignore
  }
}

export function loadCachedWeather(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as WeatherSnapshot;
    if (typeof p.tempC === 'number' && p.location?.name) return p;
    return null;
  } catch {
    return null;
  }
}

export function isWeatherCacheFresh(snap: WeatherSnapshot | null): boolean {
  return Boolean(snap && Date.now() - snap.fetchedAt < CACHE_TTL_MS);
}

/** Natural prose summary for ORBIS when asked about the weather */
export function getCachedWeatherSummary(): string | null {
  const snap = loadCachedWeather();
  if (!snap) return null;
  const unit = loadSavedWeatherUnit();
  return `In ${snap.location.name}, it is currently ${formatTemp(snap.tempC, unit)} and ${snap.condition.toLowerCase()}, feeling like ${formatTemp(snap.feelsLikeC, unit)} with ${snap.humidity}% humidity and ${Math.round(snap.windKmh)} km/h wind.`;
}

export async function searchWeatherCities(query: string): Promise<WeatherLocation[]> {
  const q = query.trim();
  if (q.length < 2) return WEATHER_PRESETS;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=6&language=en&format=json`;
  const res = await fetchWithTimeout(url, { timeoutMs: 8000, retries: 1 });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    results?: Array<{
      name?: string;
      admin1?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
    }>;
  };
  return (data.results || [])
    .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number' && r.name)
    .map((r) => ({
      name: r.name!,
      admin: r.admin1,
      country: r.country,
      lat: r.latitude!,
      lon: r.longitude!,
    }));
}

export async function fetchWeatherForLocation(loc: WeatherLocation): Promise<WeatherSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(4)}&longitude=${loc.lon.toFixed(4)}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m' +
    '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1';
  const res = await fetchWithTimeout(url, { timeoutMs: 8000, retries: 1 });
  if (!res.ok) throw new Error(`Weather service returned HTTP ${res.status}`);
  const data = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      is_day?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
    };
  };
  const c = data.current;
  if (!c || typeof c.temperature_2m !== 'number') {
    throw new Error('Incomplete weather payload.');
  }
  const code = Number(c.weather_code ?? 0);
  const snap: WeatherSnapshot = {
    location: loc,
    tempC: c.temperature_2m,
    feelsLikeC: Number(c.apparent_temperature ?? c.temperature_2m),
    highC: Number(data.daily?.temperature_2m_max?.[0] ?? c.temperature_2m),
    lowC: Number(data.daily?.temperature_2m_min?.[0] ?? c.temperature_2m),
    humidity: Math.round(Number(c.relative_humidity_2m ?? 0)),
    windKmh: Number(c.wind_speed_10m ?? 0),
    code,
    condition: mapWmoCode(code),
    isDay: c.is_day !== 0,
    fetchedAt: Date.now(),
  };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    // ignore
  }
  return snap;
}
