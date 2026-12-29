import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Pencil,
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

interface WeatherPillProps {
  onOpenSettings?: () => void;
  variant?: 'default' | 'banner';
  darkSurface?: boolean;
  bannerBg?: string;
  bannerBorder?: string;
  bannerInk?: string;
}

/**
 * Minimal weather symbol (or compact frosted banner pill directly below Date & Time).
 * Clicking reveals a compact weather readout with a corner Edit icon
 * that navigates directly to App Settings -> Weather Location.
 */
export const WeatherPill: React.FC<WeatherPillProps> = ({
  onOpenSettings,
  variant = 'default',
  darkSurface = false,
  bannerBg,
  bannerBorder,
  bannerInk,
}) => {
  const [snap, setSnap] = useState<WeatherSnapshot | null>(() => loadCachedWeather());
  const [unit, setUnit] = useState<'C' | 'F'>(() => loadSavedWeatherUnit());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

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
          void loadFor(syncedLoc, false);
        }
      }
    };
    window.addEventListener('orbit-prefs-synced', onPrefsSynced);
    return () => window.removeEventListener('orbit-prefs-synced', onPrefsSynced);
  }, [loadFor]);

  // Also refresh local display immediately when updated inside App Settings
  useEffect(() => {
    const onPrefUpdated = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key === 'orbitWeatherUnit_v1') {
        setUnit(loadSavedWeatherUnit());
      } else if (key === 'orbitWeatherLocation_v1') {
        setSnap(loadCachedWeather());
        const loc = loadSavedWeatherLocation();
        if (loc) void loadFor(loc, false);
      }
    };
    window.addEventListener('orbit-pref-updated', onPrefUpdated);
    return () => window.removeEventListener('orbit-pref-updated', onPrefUpdated);
  }, [loadFor]);

  // Only auto-fetch on load when the user already picked a city OR already granted geolocation.
  useEffect(() => {
    const saved = loadSavedWeatherLocation();
    if (saved) {
      if (!isWeatherCacheFresh(loadCachedWeather())) {
        void loadFor(saved, false);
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
                void loadFor({ name: 'My Location', lat: pos.coords.latitude, lon: pos.coords.longitude }, true);
              },
              () => {}
            );
          }
        })
        .catch(() => {});
    }
  }, [loadFor]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleUnit = () => {
    const next = unit === 'C' ? 'F' : 'C';
    setUnit(next);
    saveWeatherUnit(next);
  };

  const tooltipText = snap
    ? `${formatTemp(snap.tempC, unit)} · ${snap.condition} · ${snap.location.name}`
    : 'Local Weather — Click to view or set city';

  const isBanner = variant === 'banner';

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={snap ? `Weather: ${tooltipText}` : 'Local Weather'}
        aria-expanded={open}
        title={tooltipText}
        style={
          isBanner
            ? {
                backgroundColor: bannerBg,
                borderColor: bannerBorder,
                color: bannerInk,
              }
            : undefined
        }
        className={
          isBanner
            ? `orbit-tap h-[30px] px-2.5 rounded-full border inline-flex items-center gap-1.5 text-xs font-bold backdrop-blur-md transition cursor-pointer ${
                darkSurface ? 'hover:bg-white/20' : 'hover:bg-white/90'
              } ${open ? 'ring-2 ring-sky-400/50' : ''}`
            : `orbit-tap w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                open
                  ? 'bg-sky-500/18 text-sky-300 ring-1 ring-sky-400/40'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] text-slate-200'
              }`
        }
      >
        {snap ? (
          renderWeatherIcon(snap.code, isBanner ? 'w-3.5 h-3.5 shrink-0' : 'w-[18px] h-[18px]')
        ) : (
          <CloudSun className={isBanner ? 'w-3.5 h-3.5 shrink-0' : 'w-[18px] h-[18px] text-sky-300'} />
        )}
        {isBanner && (
          <span className="font-mono-num leading-none">
            {snap ? formatTemp(snap.tempC, unit) : 'Weather'}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Local Weather Details"
          className={`orbit-popover-in absolute ${
            isBanner ? 'left-0 top-9' : 'right-0 top-11'
          } z-40 w-64 rounded-2xl bg-orbit-card border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-3.5 space-y-2.5`}
        >
          {/* Corner Edit action — revealed ONLY after clicking the weather symbol */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
            {snap && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadFor(snap.location, false)}
                aria-label="Refresh weather"
                title="Refresh weather"
                className="orbit-tap w-6 h-6 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.08] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings?.();
              }}
              aria-label="Edit weather location"
              title="Change location in Settings"
              className="orbit-tap w-6 h-6 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/12 flex items-center justify-center cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>

          {snap ? (
            <>
              <div className="flex items-center gap-2.5 pr-12">
                <span className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-400/20 flex items-center justify-center shrink-0">
                  {renderWeatherIcon(snap.code, 'w-5 h-5')}
                </span>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={toggleUnit}
                    title="Click to switch °C / °F"
                    className="text-lg font-mono-num font-extrabold text-white hover:text-sky-300 leading-tight cursor-pointer"
                  >
                    {formatTemp(snap.tempC, unit)}
                  </button>
                  <div className="text-[11px] font-medium text-slate-400 truncate">{snap.condition}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{snap.location.name}</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8 text-[10.5px] text-slate-400 font-mono-num">
                <span>
                  H {formatTemp(snap.highC, unit)} · L {formatTemp(snap.lowC, unit)}
                </span>
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-0.5">
                    <Droplets className="w-3 h-3 text-sky-400" /> {snap.humidity}%
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Wind className="w-3 h-3 text-slate-400" /> {Math.round(snap.windKmh)}
                  </span>
                </span>
              </div>
              {error && <p className="text-[10.5px] text-amber-300">{error}</p>}
            </>
          ) : (
            <div className="space-y-2 pr-6">
              <div className="flex items-center gap-2">
                <CloudSun className="w-5 h-5 text-sky-300 shrink-0" />
                <div className="text-xs font-bold text-white">Local Weather</div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                No city configured yet. Tap the edit icon to pick your city in Settings.
              </p>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenSettings();
                  }}
                  className="orbit-tap w-full py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 cursor-pointer"
                >
                  Set Location in Settings
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface WeatherLocationEditorProps {
  autoFocusInput?: boolean;
  onUpdated?: (loc: WeatherLocation) => void;
  onClose?: () => void;
}

/**
 * Reusable Weather Location & Unit editor rendered inside App Settings -> General.
 */
export const WeatherLocationEditor: React.FC<WeatherLocationEditorProps> = ({
  autoFocusInput = false,
  onUpdated,
  onClose,
}) => {
  const [unit, setUnit] = useState<'C' | 'F'>(() => loadSavedWeatherUnit());
  const [savedLoc, setSavedLoc] = useState<WeatherLocation | null>(() => loadSavedWeatherLocation());
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WeatherLocation[]>(WEATHER_PRESETS);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocusInput) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [autoFocusInput]);

  const selectLocation = async (loc: WeatherLocation) => {
    setLoading(true);
    setError('');
    setStatus('');
    try {
      await fetchWeatherForLocation(loc);
      saveWeatherLocation(loc);
      setSavedLoc(loc);
      setStatus(`Saved ${loc.name}`);
      onUpdated?.(loc);
    } catch (err) {
      saveWeatherLocation(loc);
      setSavedLoc(loc);
      setError(err instanceof Error ? err.message : 'Saved city — weather offline right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setResults(WEATHER_PRESETS);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const found = await searchWeatherCities(query);
      setResults(found);
      if (found.length === 0) setError('No matching cities found.');
    } catch {
      setError('City search offline right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable on this browser.');
      return;
    }
    setLoading(true);
    setError('');
    setStatus('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await selectLocation({
          name: 'Local Weather',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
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

  const handleUnit = (next: 'C' | 'F') => {
    setUnit(next);
    saveWeatherUnit(next);
  };

  return (
    <div className="p-3 rounded-xl bg-orbit-bg border border-white/10 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-semibold text-white inline-flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate">{savedLoc ? savedLoc.name : 'Choose a city'}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(['C', 'F'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => handleUnit(u)}
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer transition ${
                unit === u
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              °{u}
            </button>
          ))}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close weather location editor"
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSearch} className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            ref={inputRef}
            aria-label="Weather city search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city (e.g. Chennai, Ooty)..."
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-50"
        >
          Search
        </button>
        <button
          type="button"
          onClick={handleUseGps}
          title="Use current GPS location"
          aria-label="Use GPS location"
          className="h-8 px-2 rounded-lg border border-white/10 bg-orbit-card text-sky-300 hover:border-sky-400/50 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5" />
        </button>
      </form>

      {error && <p className="text-[11px] text-amber-300">{error}</p>}
      {status && !error && <p className="text-[11px] text-emerald-400 font-medium">{status}</p>}

      <div className="flex flex-wrap gap-1.5">
        {results.map((c) => (
          <button
            key={`${c.name}-${c.lat}-${c.lon}`}
            type="button"
            disabled={loading}
            onClick={() => void selectLocation(c)}
            className={`orbit-tap px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition ${
              savedLoc?.name === c.name
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                : 'border-white/10 bg-orbit-card hover:border-emerald-500/40 text-slate-200'
            }`}
          >
            {c.name}
            {c.admin ? `, ${c.admin}` : c.country ? `, ${c.country}` : ''}
          </button>
        ))}
      </div>
    </div>
  );
};
