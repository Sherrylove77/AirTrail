import { describe, expect, it } from 'vitest';
import type { Flight, Trip } from '../../types';
import { boardingTag, buildRows, compass, group, pnrFor, shortDate } from './helpers';

const DEP = Date.UTC(2026, 11, 25, 1, 0);
const ARR = Date.UTC(2026, 11, 25, 3, 20);

function makeFlight(patch: Partial<Flight> = {}): Flight {
  return {
    flightIata: 'CA1831',
    date: '2026-12-25',
    status: 'scheduled',
    dep: { iata: 'SHA', timezone: 'Asia/Shanghai', scheduled: DEP, gate: 'A12', terminal: 'T2' },
    arr: { iata: 'PEK', timezone: 'Asia/Shanghai', scheduled: ARR, gate: 'C08', baggage: '5' },
    durationMin: 140,
    source: 'realtime',
    fetchedAt: DEP,
    ...patch,
  };
}

describe('pnrFor', () => {
  it('同一行程生成的定位码稳定且为 6 位', () => {
    const trip = { flightIata: 'CA1831', date: '2026-12-25', id: 'abc' } as Trip;
    expect(pnrFor(trip)).toBe(pnrFor(trip));
    expect(pnrFor(trip)).toHaveLength(6);
    expect(pnrFor({ ...trip, id: 'xyz' })).not.toBe(pnrFor(trip));
  });
});

describe('boardingTag / shortDate / group / compass', () => {
  it('登机牌状态标签', () => {
    expect(boardingTag(makeFlight({ status: 'landed' }), DEP)).toBe('FLOWN');
    expect(boardingTag(makeFlight({ status: 'active' }), DEP + 60000)).toBe('IN THE AIR');
    // 原始状态停留在 active、但已过到达时间时显示 FLOWN，不再 IN THE AIR
    expect(boardingTag(makeFlight({ status: 'active' }), ARR + 60000)).toBe('FLOWN');
    expect(boardingTag(makeFlight({ status: 'cancelled' }), DEP)).toBe('CHANGED');
    expect(boardingTag(makeFlight(), DEP - 3600000)).toBe('UPCOMING');
  });

  it('短日期与千分位', () => {
    expect(shortDate('2026-12-25')).toBe('Dec 25');
    expect(group(12345.6)).toBe('12,346');
  });

  it('航向转方位', () => {
    expect(compass(0)).toBe('0° 北');
    expect(compass(90)).toBe('90° 东');
    expect(compass(315)).toBe('315° 西北');
  });
});

describe('buildRows', () => {
  it('未起飞时只有计划起飞、飞行、计划到达和到达信息', () => {
    const rows = buildRows(makeFlight(), DEP - 3600000);
    expect(rows.map((r) => r.key)).toEqual(['dep-plan', 'air', 'arr-plan', 'arr-info']);
    expect(rows[0]).toMatchObject({ label: '计划起飞', time: '09:00' });
    expect(rows[3].note).toContain('行李转盘 5');
  });

  it('实际起飞后出现实际起飞行并标注延误', () => {
    const flight = makeFlight({
      status: 'active',
      dep: {
        iata: 'SHA',
        timezone: 'Asia/Shanghai',
        scheduled: DEP,
        actual: DEP + 20 * 60000,
        gate: 'A12',
      },
    });
    const rows = buildRows(flight, DEP + 30 * 60000);
    const actual = rows.find((r) => r.key === 'dep-actual');
    expect(actual).toMatchObject({ time: '09:20', planned: '09:00', note: '晚点 20 分', tone: 'warn' });
    expect(rows.find((r) => r.key === 'air')?.label).toBe('飞行中');
  });
});
