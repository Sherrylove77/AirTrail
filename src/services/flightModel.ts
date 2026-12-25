import type { Tone } from '../theme';
import type {
  AircraftInfo,
  AirportRef,
  Flight,
  FlightChange,
  FlightEnd,
  FlightStatus,
  LivePosition,
} from '../types';
import type { RawEndpoint, RawFutureFlight, RawRealtimeFlight } from './aviationstack';
import { getAirport } from './airports';
import { clamp01, haversineKm } from './geo';
import {
  deviceToday,
  diffDays,
  formatAgo,
  formatClock,
  formatCountdown,
  formatDateInZone,
  wallClockToEpoch,
  wallClockToMinutes,
} from './time';

function toMs(iso?: string | null): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapStatus(raw?: string | null): FlightStatus {
  switch ((raw ?? '').toLowerCase()) {
    case 'scheduled':
      return 'scheduled';
    case 'active':
      return 'active';
    case 'landed':
      return 'landed';
    case 'cancelled':
      return 'cancelled';
    case 'diverted':
      return 'diverted';
    case 'incident':
      return 'incident';
    default:
      return 'unknown';
  }
}

function airportRef(iata: string | undefined, icao: string | undefined, name?: string): AirportRef | null {
  const code = iata?.trim().toUpperCase();
  if (!code) return null;
  const ref = getAirport(code) ?? { iata: code };
  return {
    ...ref,
    icao: ref.icao ?? icao?.trim().toUpperCase() ?? undefined,
    name: ref.name ?? name,
  };
}

function realtimeEnd(raw: RawEndpoint | undefined): FlightEnd | null {
  const ref = airportRef(raw?.iata, raw?.icao, raw?.airport);
  if (!ref) return null;
  const scheduled = wallClockToEpoch(raw?.scheduled, raw?.timezone);
  const delayMin = toNumber(raw?.delay);
  let estimated = wallClockToEpoch(raw?.estimated, raw?.timezone);
  // 接口有时只给出延误分钟数而没有更新预计时间，按"计划 + 延误"补出预计时间
  if (
    scheduled != null &&
    delayMin != null &&
    delayMin > 0 &&
    (estimated == null || estimated === scheduled)
  ) {
    estimated = scheduled + delayMin * 60000;
  }
  return {
    ...ref,
    timezone: raw?.timezone ?? undefined,
    terminal: raw?.terminal ?? null,
    gate: raw?.gate ?? null,
    baggage: raw?.baggage ?? null,
    scheduled,
    estimated,
    actual:
      wallClockToEpoch(raw?.actual, raw?.timezone) ??
      wallClockToEpoch(raw?.actual_runway, raw?.timezone),
    delayMin,
  };
}

/** aviationstack /v1/flights 的单条记录 → 统一模型 */
export function normalizeRealtime(raw: RawRealtimeFlight): Flight | null {
  const dep = realtimeEnd(raw.departure);
  const arr = realtimeEnd(raw.arrival);
  const flightIata = raw.flight?.iata?.trim().toUpperCase();
  if (!dep || !arr || !flightIata) return null;

  const date =
    (dep.scheduled != null ? formatDateInZone(dep.scheduled, dep.timezone) : null) ??
    raw.flight_date ??
    '';
  const durationMin =
    dep.scheduled != null && arr.scheduled != null && arr.scheduled > dep.scheduled
      ? Math.round((arr.scheduled - dep.scheduled) / 60000)
      : null;

  let live: LivePosition | null = null;
  if (raw.live && raw.live.latitude != null && raw.live.longitude != null) {
    live = {
      lat: raw.live.latitude,
      lng: raw.live.longitude,
      altitudeM: raw.live.altitude ?? null,
      speedKmh: raw.live.speed_horizontal ?? null,
      heading: raw.live.direction ?? null,
      verticalRate: raw.live.speed_vertical ?? null,
      onGround: !!raw.live.is_ground,
      updatedAt: toMs(raw.live.updated) ?? Date.now(),
      source: 'aviationstack',
    };
  }

  let aircraft: AircraftInfo | null = null;
  if (
    raw.aircraft &&
    (raw.aircraft.registration || raw.aircraft.icao || raw.aircraft.iata || raw.aircraft.icao24)
  ) {
    aircraft = {
      registration: raw.aircraft.registration ?? null,
      typeCode: raw.aircraft.icao ?? raw.aircraft.iata ?? null,
      icao24: raw.aircraft.icao24?.toLowerCase() ?? null,
    };
  }

  const cs = raw.flight?.codeshared;
  return {
    flightIata,
    flightIcao: raw.flight?.icao ?? null,
    flightNumber: raw.flight?.number ?? null,
    airlineIata: raw.airline?.iata ?? null,
    airlineIcao: raw.airline?.icao ?? null,
    airlineName: raw.airline?.name ?? null,
    codeshare: cs
      ? {
          // 接口返回的航司名和航班号可能是小写，统一成正常写法
          airlineName: cs.airline_name
            ? cs.airline_name.replace(/\b[a-z]/g, (c) => c.toUpperCase())
            : null,
          flightIata: cs.flight_iata?.toUpperCase() ?? null,
        }
      : null,
    date,
    status: mapStatus(raw.flight_status),
    dep,
    arr,
    durationMin,
    live,
    aircraft,
    source: 'realtime',
    fetchedAt: Date.now(),
  };
}

function futureEnd(
  raw: { iataCode?: string; icaoCode?: string; terminal?: string | null; gate?: string | null; scheduledTime?: string } | undefined,
): FlightEnd | null {
  const ref = airportRef(raw?.iataCode, raw?.icaoCode);
  if (!ref) return null;
  return {
    ...ref,
    terminal: raw?.terminal ?? null,
    gate: raw?.gate ?? null,
    scheduledLocal: raw?.scheduledTime ?? null,
  };
}

/** aviationstack /v1/flightsFuture 的单条记录 → 统一模型（只有计划时刻，没有实时状态） */
export function normalizeFuture(raw: RawFutureFlight, date: string): Flight | null {
  const dep = futureEnd(raw.departure);
  const arr = futureEnd(raw.arrival);
  const flightIata = raw.flight?.iataNumber?.trim().toUpperCase();
  if (!dep || !arr || !flightIata) return null;

  const depMin = wallClockToMinutes(dep.scheduledLocal);
  const arrMin = wallClockToMinutes(arr.scheduledLocal);
  let durationMin: number | null = null;
  if (depMin != null && arrMin != null) {
    durationMin = arrMin >= depMin ? arrMin - depMin : arrMin + 1440 - depMin;
  }

  return {
    flightIata,
    flightIcao: raw.flight?.icaoNumber ?? null,
    flightNumber: raw.flight?.number ?? null,
    airlineIata: raw.airline?.iataCode ?? null,
    airlineIcao: raw.airline?.icaoCode ?? null,
    airlineName: raw.airline?.name ?? null,
    codeshare: null,
    date,
    status: 'scheduled',
    dep,
    arr,
    durationMin,
    live: null,
    aircraft: raw.aircraft
      ? { typeCode: raw.aircraft.modelCode ?? null, modelText: raw.aircraft.modelText ?? null }
      : null,
    source: 'future',
    fetchedAt: Date.now(),
  };
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

/** 用新快照覆盖旧快照；新快照缺失的字段保留旧值 */
export function mergeFlight(prev: Flight | null, next: Flight): Flight {
  if (!prev) return next;
  return {
    ...prev,
    ...stripUndefined(next),
    dep: { ...prev.dep, ...stripUndefined(next.dep) },
    arr: { ...prev.arr, ...stripUndefined(next.arr) },
    aircraft: next.aircraft ?? prev.aircraft ?? null,
    live: next.live ?? prev.live ?? null,
    codeshare: next.codeshare ?? prev.codeshare ?? null,
  };
}

export function depTimeMs(f: Flight): number | null {
  return f.dep.actual ?? f.dep.estimated ?? f.dep.scheduled ?? null;
}

export function arrTimeMs(f: Flight): number | null {
  return f.arr.actual ?? f.arr.estimated ?? f.arr.scheduled ?? null;
}

const LIVE_FRESH_MS = 15 * 60000;

/**
 * 结合当前时间推导出的有效状态。
 *
 * 数据源的原始状态可能长时间停留在 active：自动刷新窗口结束后，
 * 若仍直接展示原始状态，航班会永远显示「飞行中」。因此到达时间
 * （实际 > 预计 > 计划）已过且没有新鲜的空中位置证据时，按已到达处理。
 * 反过来，若新鲜位置显示飞机仍在空中（延误/盘旋但预计到达未更新），
 * 保持飞行中；若已在目的地附近落地，则提前按已到达处理。
 * 取消、备降、异常等终局状态不被时间推导覆盖。
 */
export function effectiveStatus(f: Flight, now: number = Date.now()): FlightStatus {
  if (
    f.status === 'cancelled' ||
    f.status === 'diverted' ||
    f.status === 'incident' ||
    f.status === 'landed'
  ) {
    return f.status;
  }

  const live = f.live;
  const liveFresh = live != null && now - live.updatedAt <= LIVE_FRESH_MS;
  const dep = depTimeMs(f);
  if (
    liveFresh &&
    live.onGround &&
    (dep == null || now >= dep) &&
    f.arr.lat != null &&
    f.arr.lng != null &&
    haversineKm({ lat: live.lat, lng: live.lng }, { lat: f.arr.lat, lng: f.arr.lng }) <= 15
  ) {
    return 'landed';
  }

  const arr = arrTimeMs(f);
  if (arr != null && now >= arr) {
    if (liveFresh && !live.onGround) return 'active';
    return 'landed';
  }
  return f.status;
}

/** 端点的钟面时间；best = 实际 > 预计 > 计划 */
export function endClock(end: FlightEnd, kind: 'scheduled' | 'best'): string {
  if (kind === 'scheduled') {
    if (end.scheduled != null) return formatClock(end.scheduled, end.timezone);
    return end.scheduledLocal ?? '--:--';
  }
  const t = end.actual ?? end.estimated ?? end.scheduled;
  if (t != null) return formatClock(t, end.timezone);
  return end.scheduledLocal ?? '--:--';
}

function delayOf(end: FlightEnd): number {
  if (end.delayMin != null) return Math.round(end.delayMin);
  const ref = end.estimated ?? end.actual;
  if (end.scheduled != null && ref != null) return Math.round((ref - end.scheduled) / 60000);
  return 0;
}

export function depDelayMin(f: Flight): number {
  return delayOf(f.dep);
}

export function arrDelayMin(f: Flight): number {
  return delayOf(f.arr);
}

/** 是否处于飞行阶段（有效状态为 active，或时间上已在起降之间） */
export function isAirborne(f: Flight, now: number): boolean {
  const status = effectiveStatus(f, now);
  if (status === 'active') return true;
  if (status !== 'scheduled') return false;
  const d = depTimeMs(f);
  const a = arrTimeMs(f);
  return d != null && a != null && now >= d && now < a;
}

/** 飞行进度 0-1；未起飞返回 0，无法判断返回 null */
export function flightProgress(f: Flight, now: number): number | null {
  const status = effectiveStatus(f, now);
  if (status === 'landed') return 1;
  if (status !== 'active' && status !== 'scheduled') return 0;
  const d = depTimeMs(f);
  const a = arrTimeMs(f);
  if (d == null || a == null || a <= d) return status === 'active' ? null : 0;
  if (now < d) return 0;
  return clamp01((now - d) / (a - d));
}

/** 数据来源的展示文案 */
export function sourceText(f: Flight): string {
  if (f.source === 'demo') return '演示数据';
  if (f.source === 'manual') return '手动录入';
  return f.source === 'realtime' ? 'aviationstack 实时' : 'aviationstack 计划';
}

export interface StatusInfo {
  text: string;
  tone: Tone;
}

export function statusInfo(f: Flight, now: number = Date.now()): StatusInfo {
  switch (effectiveStatus(f, now)) {
    case 'cancelled':
      return { text: '已取消', tone: 'bad' };
    case 'diverted':
      return { text: '备降', tone: 'warn' };
    case 'incident':
      return { text: '异常', tone: 'bad' };
    case 'landed':
      return { text: '已到达', tone: 'ok' };
    case 'active':
      return { text: '飞行中', tone: 'info' };
    case 'scheduled': {
      const delay = depDelayMin(f);
      if (delay >= 5) return { text: `延误 ${delay} 分`, tone: delay >= 30 ? 'bad' : 'warn' };
      const t = depTimeMs(f);
      if (t != null && now > t + 20 * 60000) return { text: '待起飞', tone: 'warn' };
      return { text: '准点', tone: 'ok' };
    }
    default:
      return { text: '未知', tone: 'dim' };
  }
}

/** 行程卡片上的一句话提示：倒计时、剩余飞行时间或已到达 */
export function tripHint(f: Flight, now: number): string {
  const dep = depTimeMs(f);
  const arr = arrTimeMs(f);
  switch (effectiveStatus(f, now)) {
    case 'cancelled':
      return '航班已取消';
    case 'diverted':
      return '航班备降';
    case 'incident':
      return '航班异常';
    case 'landed':
      return arr != null ? `已到达 · ${formatAgo(arr, now)}` : '已到达';
    case 'active':
      if (arr == null) return '飞行中';
      return arr > now ? `预计 ${formatCountdown(arr - now)} 后到达` : '即将到达';
    case 'scheduled': {
      if (dep == null) {
        const days = diffDays(f.date, deviceToday());
        if (days <= 0) return '今日出发';
        return days === 1 ? '明天出发' : `${days} 天后出发`;
      }
      return dep > now ? `距离起飞 ${formatCountdown(dep - now)}` : '等待起飞';
    }
    default:
      return '';
  }
}

function pushChange(
  out: FlightChange[],
  field: FlightChange['field'],
  label: string,
  from: string | null | undefined,
  to: string | null | undefined,
  at: number,
): void {
  const a = from ?? null;
  const b = to ?? null;
  if (a === b) return;
  if (a == null) return; // 首次公布不算变更
  out.push({ field, label, from: a, to: b ?? '待公布', at });
}

/** 比较两次快照，给出用户需要知道的变更（登机口、航站楼、时间、取消/备降） */
export function diffFlights(prev: Flight | null, next: Flight): FlightChange[] {
  if (!prev || prev.source === 'demo' || next.source === 'demo') return [];
  const out: FlightChange[] = [];
  const at = Date.now();

  pushChange(out, 'depGate', '出发登机口', prev.dep.gate, next.dep.gate, at);
  pushChange(out, 'depTerminal', '出发航站楼', prev.dep.terminal, next.dep.terminal, at);
  pushChange(out, 'arrGate', '到达登机口', prev.arr.gate, next.arr.gate, at);
  pushChange(out, 'arrTerminal', '到达航站楼', prev.arr.terminal, next.arr.terminal, at);
  pushChange(out, 'arrBaggage', '行李转盘', prev.arr.baggage, next.arr.baggage, at);

  const prevDep = depTimeMs(prev);
  const nextDep = depTimeMs(next);
  if (prevDep != null && nextDep != null && Math.abs(nextDep - prevDep) >= 5 * 60000) {
    out.push({
      field: 'depTime',
      label: '起飞时间',
      from: formatClock(prevDep, prev.dep.timezone),
      to: formatClock(nextDep, next.dep.timezone),
      at,
    });
  }

  const prevArr = arrTimeMs(prev);
  const nextArr = arrTimeMs(next);
  if (prevArr != null && nextArr != null && Math.abs(nextArr - prevArr) >= 5 * 60000) {
    out.push({
      field: 'arrTime',
      label: '到达时间',
      from: formatClock(prevArr, prev.arr.timezone),
      to: formatClock(nextArr, next.arr.timezone),
      at,
    });
  }

  if (
    prev.status !== next.status &&
    (next.status === 'cancelled' || next.status === 'diverted' || next.status === 'incident')
  ) {
    out.push({
      field: 'status',
      label: '航班状态',
      from: statusInfo(prev).text,
      to: statusInfo(next).text,
      at,
    });
  }

  return out;
}
