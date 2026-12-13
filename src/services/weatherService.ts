import { useEffect, useState } from 'react';

export type WeatherCondition =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'thunder';

export interface JeonnamWeather {
  locationName: string;
  condition: WeatherCondition;
  label: string;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  precipitationMm: number;
  weatherCode: number;
  fetchedAt: number;
}

// Jeollanam-do Yeonggwang (전남 영광 · 영광옥당중학교 인근)
const JEONNAM_LAT = 35.2772;
const JEONNAM_LON = 126.512;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

let cachedWeather: JeonnamWeather | null = null;
let inFlightFetch: Promise<JeonnamWeather | null> | null = null;

function mapWmoWeather(code: number): { condition: WeatherCondition; label: string } {
  if (code === 0) return { condition: 'clear', label: '맑음' };
  if (code === 1) return { condition: 'clear', label: '대체로 맑음' };
  if (code === 2) return { condition: 'partly_cloudy', label: '구름 조금' };
  if (code === 3) return { condition: 'cloudy', label: '흐림' };
  if (code === 45 || code === 48) return { condition: 'fog', label: '안개' };
  if (code >= 51 && code <= 57) return { condition: 'rain', label: '이슬비' };
  if (code >= 61 && code <= 67) return { condition: 'rain', label: '비' };
  if (code >= 71 && code <= 77) return { condition: 'snow', label: '눈' };
  if (code >= 80 && code <= 82) return { condition: 'rain', label: '소나기' };
  if (code === 85 || code === 86) return { condition: 'snow', label: '눈 소나기' };
  if (code >= 95 && code <= 99) return { condition: 'thunder', label: '천둥번개' };
  return { condition: 'partly_cloudy', label: '구름 조금' };
}

export async function fetchJeonnamWeather(force = false): Promise<JeonnamWeather | null> {
  if (!force && cachedWeather && Date.now() - cachedWeather.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return cachedWeather;
  }
  if (inFlightFetch) {
    return inFlightFetch;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${JEONNAM_LAT}&longitude=${JEONNAM_LON}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m` +
    `&timezone=Asia%2FSeoul`;

  inFlightFetch = fetch(url)
    .then(async (res) => {
      if (!res.ok) return cachedWeather;
      const json = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          precipitation?: number;
          rain?: number;
          snowfall?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
      };
      const cur = json.current;
      if (!cur) return cachedWeather;

      const code = Number(cur.weather_code ?? 0);
      let mapped = mapWmoWeather(code);
      // Refine when snowfall or measurable rain is explicitly reported
      if (Number(cur.snowfall ?? 0) > 0 && mapped.condition !== 'snow') {
        mapped = { condition: 'snow', label: '눈' };
      } else if (Number(cur.rain ?? 0) > 0 && mapped.condition === 'clear') {
        mapped = { condition: 'rain', label: '비' };
      }

      const next: JeonnamWeather = {
        locationName: '전남 영광',
        condition: mapped.condition,
        label: mapped.label,
        temperatureC: Math.round(Number(cur.temperature_2m ?? 0) * 10) / 10,
        humidityPct: Math.round(Number(cur.relative_humidity_2m ?? 0)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 0)),
        precipitationMm: Number(cur.precipitation ?? 0),
        weatherCode: code,
        fetchedAt: Date.now(),
      };
      cachedWeather = next;
      return next;
    })
    .catch(() => cachedWeather)
    .finally(() => {
      inFlightFetch = null;
    });

  return inFlightFetch;
}

/**
 * React hook for live Jeollanam-do (전남 영광) weather, shared across Kingdom, Plaza, and Bulletin views.
 */
export function useJeonnamWeather() {
  const [weather, setWeather] = useState<JeonnamWeather | null>(() => cachedWeather);

  useEffect(() => {
    let cancelled = false;

    const load = (force = false) => {
      fetchJeonnamWeather(force).then((next) => {
        if (!cancelled && next) {
          setWeather(next);
        }
      });
    };

    load(false);
    const timer = window.setInterval(() => load(true), WEATHER_CACHE_TTL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return weather;
}
