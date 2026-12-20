import { describe, expect, it } from 'vitest';
import { formatTemp, mapWmoCode, WEATHER_PRESETS } from '../weather';

describe('Weather utility helpers', () => {
  it('maps WMO weather codes cleanly', () => {
    expect(mapWmoCode(0)).toBe('Clear');
    expect(mapWmoCode(2)).toBe('Partly Cloudy');
    expect(mapWmoCode(45)).toBe('Foggy');
    expect(mapWmoCode(61)).toBe('Rain');
    expect(mapWmoCode(95)).toBe('Thunderstorm');
  });

  it('formats Celsius and Fahrenheit temperatures accurately', () => {
    expect(formatTemp(28.4, 'C')).toBe('28°C');
    expect(formatTemp(0, 'F')).toBe('32°F');
    expect(formatTemp(100, 'F')).toBe('212°F');
  });

  it('ships valid preset Indian cities with coordinates', () => {
    expect(WEATHER_PRESETS.some((c) => c.name === 'Chennai')).toBe(true);
    expect(WEATHER_PRESETS.some((c) => c.name === 'Ooty')).toBe(true);
    for (const c of WEATHER_PRESETS) {
      expect(Number.isFinite(c.lat)).toBe(true);
      expect(Number.isFinite(c.lon)).toBe(true);
    }
  });
});
