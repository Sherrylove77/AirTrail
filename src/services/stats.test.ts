import { describe, expect, it } from 'vitest';
import type { Trip } from '../types';
import { completedTrips, computeFootprint } from './stats';

function trip(typeCode: string | null): Trip {
  return {
    flight: {
      status: 'landed',
      dep: { iata: 'PEK' },
      arr: { iata: 'SHA' },
      aircraft: typeCode ? { typeCode } : null,
    },
  } as unknown as Trip;
}

describe('completedTrips', () => {
  it('active 已过到达时间计入已完成，取消航班不计入', () => {
    const arr = Date.UTC(2026, 11, 25, 3, 20);
    const make = (id: string, status: string): Trip =>
      ({
        id,
        flight: {
          status,
          dep: { iata: 'SHA', scheduled: arr - 140 * 60000 },
          arr: { iata: 'PEK', scheduled: arr },
        },
      }) as unknown as Trip;
    const done = completedTrips(
      [make('stale-active', 'active'), make('cancelled', 'cancelled')],
      arr + 30 * 60000,
    );
    expect(done.map((t) => t.id)).toEqual(['stale-active']);
    expect(completedTrips([make('active', 'active')], arr - 60000)).toEqual([]);
  });
});

describe('computeFootprint aircraftTypes', () => {
  it('groups by model name with share of known types', () => {
    const fp = computeFootprint([trip('A21N'), trip('32Q'), trip('B738'), trip(null)], Date.now());
    expect(fp.aircraftTypes).toHaveLength(2);
    expect(fp.aircraftTypes[0]).toMatchObject({ name: 'Airbus A321neo', count: 2 });
    expect(fp.aircraftTypes[0].share).toBeCloseTo(2 / 3);
    expect(fp.aircraftTypes[1]).toMatchObject({ name: 'Boeing 737-800', count: 1 });
    expect(fp.aircraftUnknown).toBe(1);
  });
});
