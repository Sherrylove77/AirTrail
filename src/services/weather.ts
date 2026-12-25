import type { WeatherNow } from '../types';

const CACHE_MS = 15 * 60000;
const cache = new Map<string, WeatherNow>();

/** Open-Meteo 当前天气（无需 Key） */
export async function getAirportWeather(
  lat?: number,
  lng?: number,
): Promise<WeatherNow | null> {
  if (lat == null || lng == null) return null;
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CACHE_MS) return hit;
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${lat}&longitude=${lng}` +
      '&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto';
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = await res.json();
    const c = json?.current;
    if (!c || typeof c.temperature_2m !== 'number') return null;
    const weather: WeatherNow = {
      tempC: c.temperature_2m,
      code: typeof c.weather_code === 'number' ? c.weather_code : 0,
      windKmh: typeof c.wind_speed_10m === 'number' ? c.wind_speed_10m : 0,
      humidity: typeof c.relative_humidity_2m === 'number' ? c.relative_humidity_2m : null,
      fetchedAt: Date.now(),
    };
    cache.set(key, weather);
    return weather;
  } catch {
    return null;
  }
}

const WMO: Record<number, string> = {
  0: '晴',
  1: '晴间多云',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾凇',
  51: '毛毛雨',
  53: '毛毛雨',
  55: '毛毛雨',
  56: '冻毛毛雨',
  57: '冻毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '阵雨',
  81: '阵雨',
  82: '强阵雨',
  85: '阵雪',
  86: '强阵雪',
  95: '雷阵雨',
  96: '雷暴伴冰雹',
  99: '雷暴伴冰雹',
};

export function weatherText(code: number): string {
  return WMO[code] ?? '未知';
}
