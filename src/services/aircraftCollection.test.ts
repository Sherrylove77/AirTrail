import { describe, expect, it } from 'vitest';
import type { Trip } from '../types';
import {
  aircraftFamily,
  aircraftFamilySpec,
  aircraftFullName,
  computeAircraftCollection,
  estimateCarbon,
} from './aircraftCollection';

const NOW = Date.UTC(2026, 11, 26, 12, 0);

function trip(
  id: string,
  date: string,
  typeCode: string | null,
  dep = 'KMG',
  arr = 'XMN',
): Trip {
  const arrMs = Date.parse(`${date}T08:49:00Z`);
  return {
    id,
    flightIata: 'SC2239',
    date,
    createdAt: 0,
    changes: [],
    flight: {
      flightIata: 'SC2239',
      date,
      status: 'landed',
      dep: { iata: dep, scheduled: arrMs - 125 * 60000, actual: arrMs - 124 * 60000 },
      arr: { iata: arr, scheduled: arrMs, actual: arrMs },
      aircraft: typeCode ? { typeCode } : null,
      source: 'manual',
      fetchedAt: arrMs,
    },
  } as unknown as Trip;
}

describe('aircraftFamily', () => {
  it('按代码/名称归类家族', () => {
    expect(aircraftFamily('B738')).toBe('b737');
    expect(aircraftFamily('A21N')).toBe('a321');
    expect(aircraftFamily('32Q')).toBe('a321');
    expect(aircraftFamily('A359')).toBe('a350');
    expect(aircraftFamily('B77W')).toBe('b777');
    expect(aircraftFamily('C919')).toBe('c919');
    expect(aircraftFamily('ARJ2')).toBe('arj21');
    expect(aircraftFamily('AT76')).toBe('prop');
    expect(aircraftFamily('XXXX')).toBe('unknown');
    expect(aircraftFamilySpec('A388').engines).toBe(4);
    expect(aircraftFamilySpec('B738').seats).toEqual([138, 204]);
  });

  it('全称中文制造商', () => {
    expect(aircraftFullName('B738')).toBe('波音 737-800');
    expect(aircraftFullName('A21N')).toBe('空客 A321neo');
    expect(aircraftFullName('C919')).toBe('商飞 C919');
    expect(aircraftFullName(null)).toBeNull();
  });
});

describe('estimateCarbon', () => {
  it('按距离分档估算个人与全机碳排', () => {
    const spec = aircraftFamilySpec('B738');
    const short = estimateCarbon(800, spec)!;
    expect(short.factorKgPerKm).toBe(0.18);
    expect(short.perPassengerKg).toBeCloseTo(144);
    expect(short.totalTonnes).toBeGreaterThan(20);
    const long = estimateCarbon(1680, spec)!;
    expect(long.factorKgPerKm).toBe(0.13);
    expect(long.perPassengerKg).toBeCloseTo(218.4);
    expect(estimateCarbon(null, spec)).toBeNull();
    expect(estimateCarbon(1000, aircraftFamilySpec('XXXX'))!.totalTonnes).toBeNull();
  });
});

describe('computeAircraftCollection', () => {
  const trips = [
    trip('a', '2026-12-13', 'B738'),
    trip('b', '2026-06-01', 'A21N', 'SHA', 'PEK'),
    trip('c', '2025-03-02', 'B738', 'XMN', 'SHA'),
    trip('d', '2026-01-10', null),
    trip('e', '2026-12-20', 'C919', 'SHA', 'TFU'),
  ];

  it('种数/制造商/常见/最近解锁聚合', () => {
    const c = computeAircraftCollection(trips, NOW);
    expect(c.typeCount).toBe(3);
    expect(c.knownCount).toBe(4);
    expect(c.unknownCount).toBe(1);
    expect(c.items[0]).toMatchObject({ name: '波音 737-800', count: 2 });
    expect(c.items[0].share).toBeCloseTo(0.5);
    expect(c.manufacturers).toContainEqual({ name: '波音', types: 1, count: 2 });
    expect(c.special).toMatchObject({
      name: '商飞 C919',
      firstDate: '2026-12-20',
      firstRoute: 'SHA → TFU',
    });
    expect(c.recentUnlocks.map((i) => i.name)).toEqual([
      '商飞 C919',
      '空客 A321neo',
      '波音 737-800',
    ]);
    // 737 首次解锁是 2025 年那段，不是 2026 年
    expect(c.items[0].firstDate).toBe('2025-03-02');
    expect(c.years).toEqual([2026, 2025]);
  });

  it('年份筛选只统计该年', () => {
    const c = computeAircraftCollection(trips, NOW, 2026);
    expect(c.typeCount).toBe(3);
    expect(c.knownCount).toBe(3);
    expect(c.items.find((i) => i.name === '波音 737-800')?.firstDate).toBe('2026-12-13');
  });
});
