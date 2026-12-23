import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import {
  fetchWeatherForLocation,
  formatTemp,
  isWeatherCacheFresh,
  loadCachedWeather,
  loadSavedWeatherLocation,
  loadSavedWeatherUnit,
  saveWeatherLocation,
  saveWeatherUnit,
  searchWeatherCities,
  WEATHER_PRESETS,
  type WeatherLocation,
  type WeatherSnapshot,
} from '../core/weather';

function renderWeatherIcon(code: number, cls = 'w-5 h-5') {
  if (code === 0 || code === 1) return <Sun className={`${cls} text-amber-400`} />;
  if (code === 2) return <CloudSun className={`${cls} text-amber-300`} />;
  if (code === 3) return <Cloud className={`${cls} text-slate-300`} />;
  if (code === 45 || code === 48) return <CloudFog className={`${cls} text-slate-400`} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className={`${cls} text-sky-300`} />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return <CloudRain className={`${cls} text-sky-400`} />;
  if ((code >= 71 && code <= 77) || (code === 85 || code === 86)) return <CloudSnow className={`${cls} text-cyan-200`} />;
  if (code >= 95) return <CloudLightning className={`${cls} text-amber-300`} />;
  return <CloudSun className={`${cls} text-sky-300`} />;
}

export const WeatherPill: React.FC = () => {
  const [snap, setSnap] = useState<WeatherSnapshot | null>(() => loadCachedWeather());
  const [unit, setUnit] = useState<'C' | 'F'>(() => loadSavedWeatherUnit());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WeatherLocation[]>(WEATHER_PRESETS);

  const loadFor = useCallback(async (loc: WeatherLocation, persist = true) => {
    setLoading(true);
    setError('');
    try {
      const fresh = await fetchWeatherForLocation(loc);
      setSnap(fresh);
      if (persist) saveWeatherLocation(loc);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Weather unavailable offline.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload weather automatically when synced prefs arrive from Cloud (Desktop / Web / Mobile parity)
  useEffect(() => {
    const onPrefsSynced = () => {
      const nextUnit = loadSavedWeatherUnit();
      setUnit(nextUnit);
      const syncedLoc = loadSavedWeatherLocation();
      if (syncedLoc) {
        const cached = loadCachedWeather();
        if (
          !cached ||
          cached.location.lat.toFixed(2) !== syncedLoc.lat.toFixed(2) ||
          cached.location.lon.toFixed(2) !== syncedLoc.lon.toFixed(2) ||
          !isWeatherCacheFresh(cached)
        ) {
          loadFor(syncedLoc, false);
        }
      }
    };
    window.addEventListener('orbit-prefs-synced', onPrefsSynced);
    return () => window.removeEventListener('orbit-prefs-synced', onPrefsSynced);
  }, [loadFor]);

  // Only auto-fetch on load when the user already picked a city OR already granted geolocation.
  // Never triggers unsolicited browser permission prompts on first visit!
  useEffect(() => {
    const saved = loadSavedWeatherLocation();
    if (saved) {
      if (!isWeatherCacheFresh(loadCachedWeather())) {
        loadFor(saved, false);
      }
      return;
    }
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted' && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                loadFor({ name: 'My Location', lat: pos.coords.latitude, lon: pos.coords.longitude }, true);
              },
              () => {}
            );
          }
        })
        .catch(() => {});
    }
  }, [loadFor]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable on this browser.');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const loc: WeatherLocation = {
          name: 'Local Weather',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        await loadFor(loc, true);
        setPickerOpen(false);
      },
      (err) => {
        setLoading(false);
        setError(
          err.code === 1
            ? 'Location denied. Pick a city manually below.'
            : 'Could not determine your location.'
        );
      },
      { timeout: 10000 }
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setResults(WEATHER_PRESETS);
      return;
    }
    setLoading(true);
    try {
      const found = await searchWeatherCities(query);
      setResults(found);
      if (found.length === 0) setError('No matching cities found.');
      else setError('');
    } catch {
      setError('City search offline right now.');
    } finally {
      setLoading(false);
    }
  };

  const toggleUnit = () => {
    const next = unit === 'C' ? 'F' : 'C';
    setUnit(next);
    saveWeatherUnit(next);
  };

  return (
    <div className="relative">
      <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {snap ? (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-400/25 flex items-center justify-center shrink-0">
              {renderWeatherIcon(snap.code, 'w-5 h-5')}
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={toggleUnit}
                  title="Click to switch °C / °F"
                  className="text-base sm:text-lg font-mono-num font-extrabold text-white cursor-pointer hover:text-sky-300"
                >
                  {formatTemp(snap.tempC, unit)}
                </button>
                <span className="text-xs font-semibold text-slate-300 truncate">{snap.condition}</span>
                <button
                  type="button"
                  onClick={() => setPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer"
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[140px]">{snap.location.name}</span>
                </button>
              </div>
              <div className="flex items-center gap-3 text-[10.5px] text-slate-400 font-mono-num flex-wrap">
                <span>
                  H {formatTemp(snap.highC, unit)} · L {formatTemp(snap.lowC, unit)}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Droplets className="w-3 h-3 text-sky-400" /> {snap.humidity}%
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Wind className="w-3 h-3 text-slate-400" /> {Math.round(snap.windKmh)} km/h
                </span>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-sky-500/12 border border-sky-400/25 flex items-center justify-center shrink-0">
              <CloudSun className="w-4 h-4 text-sky-300" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-white group-hover:text-sky-300">
                Add Local Weather
              </span>
              <span className="block text-[10.5px] text-slate-400">
                Pick a city or use GPS · free, no API key needed
              </span>
            </span>
          </button>
        )}

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {snap && (
            <button
              type="button"
              disabled={loading}
              onClick={() => loadFor(snap.location, false)}
              aria-label="Refresh weather"
              className="orbit-tap w-7 h-7 rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:text-sky-300 flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="orbit-tap px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3 h-3" />
            {snap ? 'Change' : 'Set City'}
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div
          role="dialog"
          aria-label="Weather location picker"
          className="mt-2 p-3 rounded-2xl bg-orbit-card border border-white/12 shadow-xl space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-white">Weather Location</span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Close weather picker"
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <form onSubmit={handleSearch} className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city (e.g. Chennai, Ooty)..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/50"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleUseGps}
              title="Use current GPS location"
              className="px-2.5 py-1.5 rounded-lg border border-white/12 bg-orbit-bg text-sky-300 hover:border-sky-400/50 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">GPS</span>
            </button>
          </form>
          {error && <p className="text-[11px] text-amber-300">{error}</p>}
          <div className="flex flex-wrap gap-1.5">
            {results.map((c) => (
              <button
                key={`${c.name}-${c.lat}-${c.lon}`}
                type="button"
                onClick={async () => {
                  await loadFor(c, true);
                  setPickerOpen(false);
                }}
                className="orbit-tap px-2.5 py-1 rounded-full border border-white/12 bg-orbit-bg hover:border-cyan-400/45 hover:bg-cyan-500/12 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                {c.name}
                {c.admin ? `, ${c.admin}` : c.country ? `, ${c.country}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
