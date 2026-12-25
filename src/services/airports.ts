import AIRPORTS from '../data/airports.json';
import type { AirportRef } from '../types';

/** [名称, 城市, ISO2 国家码, 纬度, 经度, ICAO] */
type AirportRow = [string, string, string, number, number, string];

const DB = AIRPORTS as unknown as Record<string, AirportRow>;

export function getAirport(iata?: string | null): AirportRef | null {
  if (!iata) return null;
  const code = iata.trim().toUpperCase();
  const row = DB[code];
  if (!row) return { iata: code };
  return {
    iata: code,
    name: row[0],
    city: row[1] ? row[1].replace(/\s*\([^)]*\)\s*$/, '') : undefined,
    country: row[2] || undefined,
    lat: row[3],
    lng: row[4],
    icao: row[5] || undefined,
  };
}

export function countryName(iso2?: string | null): string {
  if (!iso2) return '';
  try {
    const names = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
    return names.of(iso2.toUpperCase()) ?? iso2;
  } catch {
    return iso2;
  }
}

/** ISO 3166-1 alpha-2 国家码转国旗 emoji（区域指示符号）。 */
export function flagEmoji(iso2?: string | null): string {
  if (!iso2 || iso2.length !== 2) return '🏳️';
  const code = iso2.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function airportTitle(a: AirportRef): string {
  if (a.city && a.name) return `${a.city} · ${a.name}`;
  return a.name ?? a.city ?? a.iata;
}

const COMMON_COUNTRIES = ['CN', 'HK', 'MO', 'TW', 'US', 'JP', 'KR', 'GB', 'FR', 'DE', 'AU', 'CA', 'SG', 'TH', 'MY'];

/** 全部国家/地区代码：常用在前，其余按中文名排序。 */
export function allCountryCodes(): string[] {
  const codes = new Set(Object.values(DB).map((row) => row[2]).filter(Boolean));
  const rest = [...codes]
    .filter((c) => !COMMON_COUNTRIES.includes(c))
    .sort((a, b) => countryName(a).localeCompare(countryName(b), 'zh-CN'));
  return [...COMMON_COUNTRIES.filter((c) => codes.has(c)), ...rest];
}
