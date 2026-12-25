import { demoSeedTrips, isDemoTripId } from '../services/demo';
import { depTimeMs } from '../services/flightModel';
import { normalizeAirportCode, normalizeFlightNumber } from '../services/flightService';
import { wallClockToMinutes } from '../services/time';
import type { FlightChange, Settings, Trip } from '../types';

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function sortKey(trip: Trip): number {
  const f = trip.flight;
  if (!f) return Number.MAX_SAFE_INTEGER;
  const ms = depTimeMs(f);
  if (ms != null) return ms;
  const min = wallClockToMinutes(f.dep.scheduledLocal);
  return min != null ? min * 60000 : Number.MAX_SAFE_INTEGER;
}

export function sortTrips(trips: Trip[]): Trip[] {
  return [...trips].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return sortKey(a) - sortKey(b);
  });
}

export function demoTrips(): Trip[] {
  const now = Date.now();
  return demoSeedTrips(now).map((seed) => ({
    id: seed.id,
    flightIata: seed.flightIata,
    date: seed.date,
    depIata: seed.flight.dep.iata,
    createdAt: now,
    flight: seed.flight,
    changes: [],
    reminderLeadMin: null,
    reminderId: null,
  }));
}

export function mergeChanges(old: FlightChange[], fresh: FlightChange[]): FlightChange[] {
  const byField = new Map<FlightChange['field'], FlightChange>();
  for (const c of [...fresh, ...old]) {
    if (!byField.has(c.field)) byField.set(c.field, c);
  }
  return [...byField.values()].sort((a, b) => b.at - a.at).slice(0, 5);
}

export function errorText(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  return message || '刷新失败';
}

/** 切换数据源时对行程列表的处理：演示模式补种子数据，真实模式清掉演示快照。 */
export function tripsForDataSource(
  list: Trip[],
  dataSource: Settings['dataSource'],
  nowMs: number,
): Trip[] {
  if (dataSource === 'demo') {
    return list.length === 0 ? demoTrips() : list;
  }
  return list
    .filter((t) => !isDemoTripId(t.id))
    .map((t) =>
      t.flight?.source === 'demo' ? { ...t, flight: null, changes: [], lastTriedAt: nowMs } : t,
    );
}

/** 导出行程为 JSON 文本（不含演示行程）。 */
export function buildExportJson(trips: Trip[]): string {
  const payload = {
    app: 'airtrail',
    version: 1,
    trips: trips
      .filter((t) => !isDemoTripId(t.id))
      .map((t) => ({
        flight: t.flightIata,
        date: t.date,
        dep: t.depIata ?? null,
        reminderMin: t.reminderLeadMin ?? null,
      })),
  };
  return JSON.stringify(payload, null, 2);
}

/** 解析导入的 JSON，返回其中尚未存在的新行程；格式不对时抛错。 */
export function parseImportedTrips(json: string, existing: Trip[], nowMs: number): Trip[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('导入内容不是合法的 JSON');
  }
  const items = (parsed as { trips?: unknown })?.trips;
  if (!Array.isArray(items)) throw new Error('导入内容缺少 trips 列表');
  const list = [...existing];
  const added: Trip[] = [];
  for (const item of items) {
    const raw = item as { flight?: unknown; date?: unknown; dep?: unknown; reminderMin?: unknown };
    const flightIata = normalizeFlightNumber(String(raw.flight ?? ''));
    const date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null;
    if (!flightIata || !date) continue;
    if (list.some((t) => t.flightIata === flightIata && t.date === date)) continue;
    const reminder = typeof raw.reminderMin === 'number' && raw.reminderMin > 0 ? raw.reminderMin : null;
    const trip: Trip = {
      id: newId(),
      flightIata,
      date,
      depIata: normalizeAirportCode(typeof raw.dep === 'string' ? raw.dep : null),
      createdAt: nowMs,
      flight: null,
      changes: [],
      reminderLeadMin: reminder,
      reminderId: null,
      lastTriedAt: nowMs,
    };
    list.push(trip);
    added.push(trip);
  }
  return added;
}
