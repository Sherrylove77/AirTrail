import type { Flight, Trip } from '../types';
import { futureDepartures, searchRealtime, type RawRealtimeFlight } from './aviationstack';
import { normalizeFuture, normalizeRealtime } from './flightModel';
import { deviceToday, diffDays } from './time';

/** 面向用户展示的错误，消息本身即可直接显示 */
export class FriendlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FriendlyError';
  }
}

export interface SearchQuery {
  flightIata: string;
  date: string;
  depIata?: string | null;
}

/** 规范化用户输入的航班号，返回 IATA 航班号（如 CA1831）；格式不对返回 null */
export function normalizeFlightNumber(input: string): string | null {
  const s = input.replace(/[\s-]/g, '').toUpperCase();
  const m = /^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/.exec(s);
  if (!m || !/[A-Z]/.test(m[1])) return null;
  return `${m[1]}${m[2]}${m[3]}`;
}

export function normalizeAirportCode(input?: string | null): string | null {
  const s = (input ?? '').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(s) ? s : null;
}

function toFlights(raw: RawRealtimeFlight[]): Flight[] {
  return raw
    .map(normalizeRealtime)
    .filter((f): f is Flight => f !== null);
}

async function futureByNumber(
  flightIata: string,
  depIata: string,
  date: string,
  apiKey: string,
): Promise<Flight[]> {
  const list = (await futureDepartures(depIata, date, apiKey))
    .map((r) => normalizeFuture(r, date))
    .filter((f): f is Flight => f !== null);
  return list.filter((f) => f.flightIata === flightIata);
}

/**
 * 按航班号 + 日期查询。
 * 今天/明天：走实时接口；更远的未来：需要出发机场三字码，走未来计划接口；
 * 昨天以前：免费版没有历史数据，直接报错。
 */
export async function searchFlights(query: SearchQuery, apiKey: string): Promise<Flight[]> {
  const delta = diffDays(query.date, deviceToday());
  if (delta < -1) throw new FriendlyError('免费版不支持查询历史航班，请选择今天或之后的日期');

  if (delta <= 1) {
    const matched = toFlights(await searchRealtime(query.flightIata, apiKey)).filter(
      (f) => f.date === query.date,
    );
    if (matched.length > 0 || delta <= 0) return matched;
  }

  const dep = normalizeAirportCode(query.depIata);
  if (!dep) throw new FriendlyError('查询未来航班需要填写出发机场三字码，例如 SHA');
  return futureByNumber(query.flightIata, dep, query.date, apiKey);
}

/** 刷新某条行程的航班快照；查不到时返回 null（调用方保留旧快照） */
export async function fetchTripFlight(trip: Trip, apiKey: string): Promise<Flight | null> {
  const delta = diffDays(trip.date, deviceToday());
  if (delta < -1) return null;

  if (delta <= 1) {
    const matched = toFlights(await searchRealtime(trip.flightIata, apiKey)).filter(
      (f) => f.date === trip.date,
    );
    if (matched.length > 0 || delta <= 0) return matched[0] ?? null;
  }

  const dep = normalizeAirportCode(trip.depIata);
  if (!dep) return null;
  const list = await futureByNumber(trip.flightIata, dep, trip.date, apiKey);
  return list[0] ?? null;
}
