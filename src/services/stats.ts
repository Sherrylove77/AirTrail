import type { Trip } from '../types';
import { getAirport } from './airports';
import { arrTimeMs } from './flightModel';
import { haversineKm } from './geo';

export interface AirportVisit {
  iata: string;
  name?: string;
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  /** 到访次数 */
  visits: number;
}

export interface CountryVisit {
  code: string;
  name: string;
  airports: number;
}

export interface AirlineVisit {
  code: string;
  name: string;
  count: number;
}

export interface RouteLine {
  from: { iata: string; lat: number; lng: number };
  to: { iata: string; lat: number; lng: number };
}

export interface FootprintStats {
  flightCount: number;
  completedCount: number;
  upcomingCount: number;
  totalKm: number;
  totalMinutes: number;
  airportCount: number;
  countryCount: number;
  airlines: AirlineVisit[];
  countries: CountryVisit[];
  airports: AirportVisit[];
  routes: RouteLine[];
  longest?: { from: string; to: string; km: number };
}

function isCompleted(trip: Trip, now: number): boolean {
  const f = trip.flight;
  if (!f) return false;
  if (f.status === 'landed') return true;
  if (f.status === 'active') return false;
  const arr = arrTimeMs(f);
  return arr != null && arr <= now;
}

/** 统计全部行程，生成飞行日志与足迹数据。只统计已取到快照的行程。 */
export function computeFootprint(trips: Trip[], now: number = Date.now()): FootprintStats {
  const airports = new Map<string, AirportVisit>();
  const countries = new Map<string, Set<string>>();
  const airlines = new Map<string, AirlineVisit>();
  const routes: RouteLine[] = [];
  let totalKm = 0;
  let totalMinutes = 0;
  let flightCount = 0;
  let completedCount = 0;
  let upcomingCount = 0;
  let longest: FootprintStats['longest'];

  const touchAirport = (iata: string): void => {
    const ref = getAirport(iata);
    const key = iata.toUpperCase();
    const existing = airports.get(key);
    if (existing) existing.visits += 1;
    else
      airports.set(key, {
        iata: key,
        name: ref?.name,
        city: ref?.city,
        country: ref?.country,
        lat: ref?.lat,
        lng: ref?.lng,
        visits: 1,
      });
    if (ref?.country) {
      const set = countries.get(ref.country) ?? new Set<string>();
      set.add(key);
      countries.set(ref.country, set);
    }
  };

  for (const trip of trips) {
    const f = trip.flight;
    if (!f) continue;
    flightCount += 1;
    if (isCompleted(trip, now)) completedCount += 1;
    else upcomingCount += 1;

    touchAirport(f.dep.iata);
    touchAirport(f.arr.iata);

    if (f.airlineIata) {
      const a = airlines.get(f.airlineIata) ?? {
        code: f.airlineIata,
        name: f.airlineName ?? f.airlineIata,
        count: 0,
      };
      a.count += 1;
      airlines.set(f.airlineIata, a);
    }

    if (f.dep.lat != null && f.dep.lng != null && f.arr.lat != null && f.arr.lng != null) {
      const km = haversineKm(
        { lat: f.dep.lat, lng: f.dep.lng },
        { lat: f.arr.lat, lng: f.arr.lng },
      );
      totalKm += km;
      routes.push({
        from: { iata: f.dep.iata, lat: f.dep.lat, lng: f.dep.lng },
        to: { iata: f.arr.iata, lat: f.arr.lat, lng: f.arr.lng },
      });
      if (!longest || km > longest.km) {
        longest = { from: f.dep.iata, to: f.arr.iata, km };
      }
    }

    if (f.durationMin) totalMinutes += f.durationMin;
  }

  return {
    flightCount,
    completedCount,
    upcomingCount,
    totalKm: Math.round(totalKm),
    totalMinutes: Math.round(totalMinutes),
    airportCount: airports.size,
    countryCount: countries.size,
    airlines: [...airlines.values()].sort((a, b) => b.count - a.count),
    countries: [...countries.entries()]
      .map(([code, set]) => ({ code, name: code, airports: set.size }))
      .sort((a, b) => b.airports - a.airports),
    airports: [...airports.values()].sort(
      (a, b) => b.visits - a.visits || a.iata.localeCompare(b.iata),
    ),
    routes,
    longest,
  };
}

/** 已完成的航班，按时间倒序，用于「行程日志」。 */
export function completedTrips(trips: Trip[], now: number = Date.now()): Trip[] {
  return trips
    .filter((t) => t.flight && isCompleted(t, now))
    .sort((a, b) => (arrTimeMs(b.flight!) ?? 0) - (arrTimeMs(a.flight!) ?? 0));
}
