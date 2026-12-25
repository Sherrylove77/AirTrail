import { describe, expect, it, vi } from 'vitest';
import type { FlightChange, Trip } from '../types';
import {
  buildExportJson,
  mergeChanges,
  parseImportedTrips,
  sortTrips,
  tripsForDataSource,
} from './tripUtils';

// tripUtils 经 flightService 依赖 aviationstack 接口层，单测里 mock 掉
// （vi.mock 会被 vitest 提升到所有 import 之前执行）
vi.mock('../services/aviationstack', () => ({
  searchRealtime: vi.fn(async () => []),
  futureDepartures: vi.fn(async () => []),
}));

function makeTrip(patch: Partial<Trip> = {}): Trip {
  return {
    id: 't1',
    flightIata: 'CA1831',
    date: '2026-12-25',
    depIata: 'SHA',
    createdAt: 0,
    flight: null,
    changes: [],
    reminderLeadMin: 120,
    reminderId: null,
    ...patch,
  };
}

describe('sortTrips', () => {
  it('按日期排序，无快照的行程排在同日最后', () => {
    const a = makeTrip({ id: 'a', date: '2026-12-26' });
    const b = makeTrip({ id: 'b', date: '2026-12-25' });
    const c = makeTrip({
      id: 'c',
      date: '2026-12-25',
      flight: {
        flightIata: 'MU5101',
        date: '2026-12-25',
        status: 'scheduled',
        dep: { iata: 'SHA', scheduled: Date.UTC(2026, 11, 25, 1, 0) },
        arr: { iata: 'PEK', scheduled: Date.UTC(2026, 11, 25, 3, 0) },
        source: 'realtime',
        fetchedAt: 0,
      },
    });
    expect(sortTrips([a, b, c]).map((t) => t.id)).toEqual(['c', 'b', 'a']);
  });

  it('不修改原数组', () => {
    const list = [makeTrip({ id: 'a', date: '2026-12-26' }), makeTrip({ id: 'b', date: '2026-12-25' })];
    sortTrips(list);
    expect(list.map((t) => t.id)).toEqual(['a', 'b']);
  });
});

describe('mergeChanges', () => {
  const change = (field: FlightChange['field'], at: number, to = 'X'): FlightChange => ({
    field,
    label: field,
    from: 'A',
    to,
    at,
  });

  it('同字段只保留最新一条，按时间倒序，最多 5 条', () => {
    const old = [change('depGate', 100, 'A12'), change('arrGate', 90)];
    const fresh = [change('depGate', 200, 'B03')];
    const merged = mergeChanges(old, fresh);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ field: 'depGate', to: 'B03' });

    const many = mergeChanges(
      [],
      [
        change('depGate', 1),
        change('depTerminal', 2),
        change('arrGate', 3),
        change('arrTerminal', 4),
        change('arrBaggage', 5),
        change('depTime', 6),
        change('arrTime', 7),
      ],
    );
    expect(many).toHaveLength(5);
    expect(many[0].field).toBe('arrTime');
  });
});

describe('tripsForDataSource', () => {
  it('切到演示且列表为空时补种子行程', () => {
    const list = tripsForDataSource([], 'demo', 0);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((t) => /^demo-\d+$/.test(t.id))).toBe(true);
  });

  it('切到演示且已有行程时不改动', () => {
    const existing = [makeTrip()];
    expect(tripsForDataSource(existing, 'demo', 0)).toBe(existing);
  });

  it('切回真实时去掉演示行程并清空演示快照', () => {
    const demoTrip = makeTrip({ id: 'demo-0' });
    const realWithDemoSnapshot = makeTrip({
      id: 'real',
      flight: {
        flightIata: 'CA1831',
        date: '2026-12-25',
        status: 'scheduled',
        dep: { iata: 'SHA' },
        arr: { iata: 'PEK' },
        source: 'demo',
        fetchedAt: 0,
      },
      changes: [{ field: 'depGate', label: '出发登机口', from: 'A', to: 'B', at: 1 }],
    });
    const list = tripsForDataSource([demoTrip, realWithDemoSnapshot], 'live', 12345);
    expect(list).toHaveLength(1);
    expect(list[0].flight).toBeNull();
    expect(list[0].changes).toEqual([]);
    expect(list[0].lastTriedAt).toBe(12345);
  });
});

describe('buildExportJson / parseImportedTrips', () => {
  it('导出不含演示行程，导入能还原', () => {
    const trips = [makeTrip(), makeTrip({ id: 'demo-1', flightIata: 'MU5101' })];
    const json = buildExportJson(trips);
    const parsed = JSON.parse(json) as { trips: unknown[] };
    expect(parsed.trips).toHaveLength(1);

    const imported = parseImportedTrips(json, [], 999);
    expect(imported).toHaveLength(1);
    expect(imported[0]).toMatchObject({
      flightIata: 'CA1831',
      date: '2026-12-25',
      depIata: 'SHA',
      reminderLeadMin: 120,
      flight: null,
      createdAt: 999,
    });
  });

  it('导入时跳过已存在和格式不对的条目', () => {
    const existing = [makeTrip()];
    const json = JSON.stringify({
      trips: [
        { flight: 'CA1831', date: '2026-12-25', dep: 'SHA' }, // 已存在
        { flight: 'mu5101', date: '2026-12-26', dep: 'sha', reminderMin: 60 }, // 新的
        { flight: 'bad!', date: '2026-12-26' }, // 航班号非法
        { flight: 'CA9999', date: '25/12/2026' }, // 日期非法
      ],
    });
    const imported = parseImportedTrips(json, existing, 0);
    expect(imported).toHaveLength(1);
    expect(imported[0]).toMatchObject({ flightIata: 'MU5101', depIata: 'SHA', reminderLeadMin: 60 });
  });

  it('非法 JSON 或缺 trips 列表时抛错', () => {
    expect(() => parseImportedTrips('not json', [], 0)).toThrow('不是合法的 JSON');
    expect(() => parseImportedTrips('{}', [], 0)).toThrow('缺少 trips 列表');
  });
});
