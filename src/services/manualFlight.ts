import type { AircraftInfo, AirportRef, Flight, FlightEnd, FlightStatus } from '../types';
import { getAirport } from './airports';
import { haversineKm } from './geo';
import { deviceToday, wallClockToMinutes } from './time';

/** 常见航司的中文名与 ICAO 二字码前缀（与演示数据保持一致） */
const AIRLINES: Record<string, { name: string; icao: string }> = {
  CA: { name: '中国国际航空', icao: 'CCA' },
  MU: { name: '东方航空', icao: 'CES' },
  CZ: { name: '南方航空', icao: 'CSN' },
  HU: { name: '海南航空', icao: 'CHH' },
  ZH: { name: '深圳航空', icao: 'CSZ' },
  '3U': { name: '四川航空', icao: 'CSC' },
  MF: { name: '厦门航空', icao: 'CXA' },
  SC: { name: '山东航空', icao: 'CDG' },
  HO: { name: '吉祥航空', icao: 'DKH' },
};

export interface ManualFlightInput {
  /** IATA 航班号，如 CA1831 */
  flightIata: string;
  /** 出发日期 YYYY-MM-DD，可早于今天 */
  date: string;
  depIata: string;
  arrIata: string;
  /** 起飞当地时间 "HH:mm"，可省略 */
  depTime?: string | null;
  /** 落地当地时间 "HH:mm"，可省略 */
  arrTime?: string | null;
  /** 飞机信息（注册号/机型等），可省略 */
  aircraft?: AircraftInfo | null;
}

/** 机场三字码是否在机场库中（有坐标才计入足迹） */
export function hasAirportCoords(iata: string): boolean {
  const ref = getAirport(iata);
  return ref?.lat != null && ref.lng != null;
}

/** 两地大圆距离（公里）；任一机场不在库中返回 null */
export function routeDistanceKm(depIata: string, arrIata: string): number | null {
  const dep = getAirport(depIata);
  const arr = getAirport(arrIata);
  if (dep?.lat == null || dep.lng == null || arr?.lat == null || arr.lng == null) return null;
  return Math.round(haversineKm({ lat: dep.lat, lng: dep.lng }, { lat: arr.lat, lng: arr.lng }));
}

function endAt(ref: AirportRef, scheduled: number | null, status: FlightStatus): FlightEnd {
  return {
    ...ref,
    terminal: null,
    gate: null,
    baggage: null,
    scheduled,
    estimated: scheduled,
    actual: status === 'scheduled' ? null : scheduled,
    delayMin: 0,
  };
}

/**
 * 由手动输入构造一条航班快照，用于补录过往航班。
 * 时间按设备时区的钟面时间解释，与演示数据一致。
 */
export function buildManualFlight(input: ManualFlightInput, now: number = Date.now()): Flight {
  const { flightIata, date, depIata, arrIata } = input;
  const [y, m, d] = date.split('-').map(Number);
  const dayStart = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0).getTime();

  const depMin = wallClockToMinutes(input.depTime);
  const arrMin = wallClockToMinutes(input.arrTime);
  const depMs = depMin == null ? null : dayStart + depMin * 60000;
  let arrMs = arrMin == null ? null : dayStart + arrMin * 60000;
  let durationMin: number | null = null;
  if (depMs != null && arrMs != null) {
    // 落地钟面时间早于起飞，按跨夜处理
    if (arrMs <= depMs) arrMs += 86400000;
    durationMin = Math.round((arrMs - depMs) / 60000);
  }

  let status: FlightStatus;
  if (depMs != null && arrMs != null) {
    status = now < depMs ? 'scheduled' : now < arrMs ? 'active' : 'landed';
  } else if (depMs != null) {
    status = now < depMs ? 'scheduled' : 'landed';
  } else {
    status = date < deviceToday() ? 'landed' : 'scheduled';
  }

  const prefix = flightIata.slice(0, 2);
  const airline = AIRLINES[prefix];

  return {
    flightIata,
    flightIcao: airline ? `${airline.icao}${flightIata.slice(2)}` : null,
    flightNumber: flightIata.slice(2),
    airlineIata: prefix,
    airlineIcao: airline?.icao ?? null,
    airlineName: airline?.name ?? null,
    codeshare: null,
    date,
    status,
    dep: endAt(getAirport(depIata) ?? { iata: depIata }, depMs, status),
    arr: endAt(getAirport(arrIata) ?? { iata: arrIata }, arrMs, status),
    durationMin,
    live: null,
    aircraft: input.aircraft ?? null,
    source: 'manual',
    fetchedAt: now,
  };
}
