import type { AircraftInfo, Flight, FlightEnd, FlightStatus, LivePosition } from '../types';
import { getAirport } from './airports';
import { arrTimeMs, depTimeMs } from './flightModel';
import { bearingDeg, clamp01, interpolate } from './geo';
import { formatDateInZone } from './time';

interface DemoRoute {
  flightIata: string;
  flightIcao: string;
  airlineIata: string;
  airlineName: string;
  dep: string;
  arr: string;
  durationMin: number;
  delayMin: number;
  depTerminal: string;
  depGate: string;
  arrTerminal: string;
  arrGate: string;
  baggage: string;
  aircraft: AircraftInfo;
}

const HOUR = 3600000;

const ROUTES: DemoRoute[] = [
  {
    flightIata: 'CA1831',
    flightIcao: 'CCA1831',
    airlineIata: 'CA',
    airlineName: '中国国际航空',
    dep: 'SHA',
    arr: 'PEK',
    durationMin: 135,
    delayMin: 0,
    depTerminal: '2',
    depGate: '29',
    arrTerminal: '3',
    arrGate: 'C12',
    baggage: '31',
    aircraft: { registration: 'B-8632', typeCode: 'A321', modelText: 'Airbus A321-200' },
  },
  {
    flightIata: 'MU5101',
    flightIcao: 'CES5101',
    airlineIata: 'MU',
    airlineName: '东方航空',
    dep: 'SHA',
    arr: 'CAN',
    durationMin: 150,
    delayMin: 35,
    depTerminal: '1',
    depGate: '12',
    arrTerminal: '2',
    arrGate: 'A05',
    baggage: '18',
    aircraft: { registration: 'B-8965', typeCode: 'A321', modelText: 'Airbus A321-200' },
  },
  {
    flightIata: 'CZ3904',
    flightIcao: 'CSN3904',
    airlineIata: 'CZ',
    airlineName: '南方航空',
    dep: 'CAN',
    arr: 'CTU',
    durationMin: 165,
    delayMin: 0,
    depTerminal: '2',
    depGate: 'B23',
    arrTerminal: '2',
    arrGate: 'D11',
    baggage: '9',
    aircraft: { registration: 'B-1706', typeCode: 'A320', modelText: 'Airbus A320-200' },
  },
  {
    flightIata: 'HU7601',
    flightIcao: 'CHH7601',
    airlineIata: 'HU',
    airlineName: '海南航空',
    dep: 'PEK',
    arr: 'XMN',
    durationMin: 185,
    delayMin: 0,
    depTerminal: '1',
    depGate: 'C08',
    arrTerminal: '4',
    arrGate: '16',
    baggage: '5',
    aircraft: { registration: 'B-6538', typeCode: 'B738', modelText: 'Boeing 737-800' },
  },
];

function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function end(iata: string, terminal: string, gate: string, baggage?: string): FlightEnd {
  const ref = getAirport(iata) ?? { iata };
  return { ...ref, timezone: deviceTimeZone(), terminal, gate, baggage: baggage ?? null };
}

/** 按当前时间在演示航线上模拟一个实时位置 */
export function simulateLive(f: Flight, now: number = Date.now()): LivePosition | null {
  if (
    f.status !== 'active' ||
    f.dep.lat == null ||
    f.dep.lng == null ||
    f.arr.lat == null ||
    f.arr.lng == null
  ) {
    return null;
  }
  const dep = depTimeMs(f);
  const arr = arrTimeMs(f);
  if (dep == null || arr == null || arr <= dep || now < dep || now >= arr) return null;
  const p = clamp01((now - dep) / (arr - dep));
  const from = { lat: f.dep.lat, lng: f.dep.lng };
  const to = { lat: f.arr.lat, lng: f.arr.lng };
  const pos = interpolate(from, to, p);
  const climb = p < 0.08 ? p / 0.08 : p > 0.92 ? (1 - p) / 0.08 : 1;
  return {
    lat: pos.lat,
    lng: pos.lng,
    altitudeM: Math.round(10600 * climb),
    speedKmh: Math.round(320 + 540 * climb),
    heading: Math.round(bearingDeg(from, to)),
    verticalRate: p < 0.08 ? 11 : p > 0.92 ? -9 : 0,
    onGround: false,
    updatedAt: now,
    icao24: null,
    squawk: null,
    source: 'demo',
  };
}

function build(route: DemoRoute, depMs: number, now: number): Flight {
  const arrMs = depMs + route.durationMin * 60000;
  const status: FlightStatus = now < depMs ? 'scheduled' : now < arrMs ? 'active' : 'landed';
  const depEstimated = depMs + route.delayMin * 60000;
  const flight: Flight = {
    flightIata: route.flightIata,
    flightIcao: route.flightIcao,
    flightNumber: route.flightIata.slice(2),
    airlineIata: route.airlineIata,
    airlineIcao: null,
    airlineName: route.airlineName,
    codeshare: null,
    date: formatDateInZone(depMs),
    status,
    dep: {
      ...end(route.dep, route.depTerminal, route.depGate),
      scheduled: depMs,
      estimated: depEstimated,
      actual: status === 'scheduled' ? null : depEstimated + 4 * 60000,
      delayMin: route.delayMin,
    },
    arr: {
      ...end(route.arr, route.arrTerminal, route.arrGate, route.baggage),
      scheduled: arrMs,
      estimated: arrMs + route.delayMin * 60000,
      actual: status === 'landed' ? arrMs + route.delayMin * 60000 - 8 * 60000 : null,
      delayMin: route.delayMin,
    },
    durationMin: route.durationMin,
    live: null,
    aircraft: route.aircraft,
    source: 'demo',
    fetchedAt: now,
  };
  flight.live = simulateLive(flight, now);
  return flight;
}

function tomorrowAt(hour: number, minute: number, now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function anchor(now: number): number {
  return Math.floor(now / HOUR) * HOUR;
}

export interface DemoSeed {
  id: string;
  flightIata: string;
  date: string;
  flight: Flight;
}

export const DEMO_TRIP_COUNT = 4;

/** 预置的 4 条演示行程：飞行中、即将起飞（延误）、已到达、明天出发 */
export function demoSeedTrips(now: number = Date.now()): DemoSeed[] {
  const base = anchor(now);
  const depTimes = [
    base - 1.2 * HOUR,
    base + 3.5 * HOUR,
    base - 7 * HOUR,
    tomorrowAt(9, 15, now),
  ];
  return ROUTES.map((route, i) => {
    const flight = build(route, depTimes[i], now);
    return { id: `demo-${i}`, flightIata: route.flightIata, date: flight.date, flight };
  });
}

export function isDemoTripId(id: string): boolean {
  return /^demo-\d+$/.test(id);
}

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

function routeForNumber(flightIata: string): DemoRoute {
  let hash = 0;
  for (const ch of flightIata) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  const base = ROUTES[hash % ROUTES.length];
  const prefix = flightIata.slice(0, 2);
  const airline = AIRLINES[prefix];
  return {
    ...base,
    flightIata,
    flightIcao: `${airline?.icao ?? prefix}${flightIata.slice(2)}`,
    airlineIata: prefix,
    airlineName: airline?.name ?? `${prefix} 航空`,
  };
}

/** 演示模式下按航班号与日期生成一条模拟航班 */
export function demoFlightFor(flightIata: string, date: string, now: number = Date.now()): Flight {
  const route = ROUTES.find((r) => r.flightIata === flightIata) ?? routeForNumber(flightIata);
  const [y, m, d] = date.split('-').map(Number);
  const depMs = new Date(y, (m || 1) - 1, d || 1, 9, 15, 0, 0).getTime();
  return build(route, depMs, now);
}

export function demoFlightForTrip(
  trip: { id: string; flightIata: string; date: string },
  now: number = Date.now(),
): Flight {
  if (isDemoTripId(trip.id)) {
    const index = Number(trip.id.slice(5));
    return demoSeedTrips(now)[index]?.flight ?? demoFlightFor(trip.flightIata, trip.date, now);
  }
  return demoFlightFor(trip.flightIata, trip.date, now);
}
