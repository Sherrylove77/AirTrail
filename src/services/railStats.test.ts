import { describe, expect, it } from 'vitest';
import {
  computeRailOverview,
  estimateTripKm,
  nextTrainTrip,
  railYears,
  trainCategory,
  trainModelIntroYear,
  trainProgress,
  tripsInYear,
} from './railStats';
import type { CoordLookup } from './railMap';
import { validateTrainTrip, type TrainTrip } from './trainTrips';

const NOW = new Date(2026, 11, 26, 12, 0).getTime();

function trip(partial: Partial<TrainTrip>): TrainTrip {
  return {
    id: partial.id ?? 't1',
    trainNo: 'G1',
    fromStation: '上海虹桥',
    toStation: '杭州东',
    depDate: '2026-12-20',
    depTime: '09:00',
    arrDate: '2026-12-20',
    arrTime: '10:00',
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

const lookup: CoordLookup = (name) => {
  const table: Record<string, [number, number]> = {
    上海虹桥: [31.19, 121.32],
    杭州东: [30.29, 120.21],
    武汉: [30.61, 114.42],
    厦门北: [24.64, 118.07],
  };
  const hit = table[name];
  return hit ? { name, lat: hit[0], lng: hit[1] } : null;
};

describe('trainCategory', () => {
  it('按车型归类，车次前缀兜底', () => {
    expect(trainCategory({ trainNo: 'G1', trainModel: 'CR400AF' })).toBe('fuxing');
    expect(trainCategory({ trainNo: 'D1', trainModel: 'CR200J' })).toBe('fuxing');
    expect(trainCategory({ trainNo: 'G1', trainModel: 'CRH380A' })).toBe('hexie');
    expect(trainCategory({ trainNo: 'C1', trainModel: 'CRH6A' })).toBe('intercity');
    expect(trainCategory({ trainNo: 'K1' })).toBe('conventional');
    expect(trainCategory({ trainNo: 'C123' })).toBe('intercity');
    expect(trainCategory({ trainNo: 'G123' })).toBe('unknown');
  });
});

describe('estimateTripKm', () => {
  it('直线距估算，未知站返回 null', () => {
    const km = estimateTripKm(trip({}), lookup);
    expect(km).not.toBeNull();
    expect(km!).toBeGreaterThan(120);
    expect(km!).toBeLessThan(180);
    expect(estimateTripKm(trip({ toStation: '不存在站' }), lookup)).toBeNull();
  });
});

describe('computeRailOverview', () => {
  const trips = [
    trip({ id: 'a', trainModel: 'CR400AF' }),
    trip({
      id: 'b',
      fromStation: '杭州东',
      toStation: '上海虹桥',
      depDate: '2026-12-21',
      arrDate: '2026-12-21',
      trainModel: 'CR400AF',
    }),
    trip({
      id: 'c',
      trainNo: 'D3271',
      fromStation: '武汉',
      toStation: '厦门北',
      depDate: '2025-05-01',
      arrDate: '2025-05-01',
      arrTime: '17:00',
    }),
    trip({
      id: 'd',
      trainNo: 'G99',
      depDate: '2026-12-28',
      arrDate: '2026-12-28',
    }),
    trip({ id: 'e', cancelled: true }),
  ];
  const overview = computeRailOverview(trips, NOW, lookup);

  it('汇总已完成/待出发/里程/车站，取消段排除', () => {
    expect(overview.completedCount).toBe(3);
    expect(overview.upcomingCount).toBe(1);
    expect(overview.stationCount).toBe(4);
    expect(overview.totalKm).toBeGreaterThan(900);
    expect(overview.kmCoveredCount).toBe(3);
    expect(overview.nextTrip?.id).toBe('d');
  });

  it('往返路线合并计数，车站到访统计', () => {
    expect(overview.routes[0].count).toBe(2);
    const shanghai = overview.stations.find((s) => s.name === '上海虹桥');
    expect(shanghai?.visits).toBe(2);
    expect(shanghai?.firstDate).toBe('2026-12-20');
    expect(shanghai?.lastDate).toBe('2026-12-21');
    expect(shanghai?.tripIds).toEqual(['a', 'b']);
  });

  it('年度回顾与列车收藏聚合', () => {
    expect(overview.years.map((y) => y.year)).toEqual([2026, 2025]);
    expect(overview.years[0].count).toBe(2);
    expect(overview.years[1].longest?.route).toContain('武汉');
    const cr400 = overview.collection.find((c) => c.label === 'CR400AF');
    expect(cr400?.count).toBe(2);
    expect(cr400?.category).toBe('fuxing');
    const dPrefix = overview.collection.find((c) => c.key === 'prefix:D');
    expect(dPrefix?.count).toBe(1);
  });

  it('里程碑达成与进度', () => {
    const first = overview.milestones.find((m) => m.id === 'first');
    expect(first?.achieved).toBe(true);
    const km1000 = overview.milestones.find((m) => m.id === 'km1000');
    expect(km1000?.progress).toBeGreaterThan(0.5);
    expect(overview.milestones.every((m) => m.progress >= 0 && m.progress <= 1)).toBe(true);
  });
});

describe('nextTrainTrip / 年份过滤', () => {
  it('行驶中优先于待出发', () => {
    const running = trip({
      id: 'run',
      depDate: '2026-12-26',
      depTime: '11:00',
      arrDate: '2026-12-26',
      arrTime: '13:00',
    });
    const upcoming = trip({ id: 'up', depDate: '2026-12-26', depTime: '12:30', arrDate: '2026-12-26', arrTime: '13:30' });
    expect(nextTrainTrip([upcoming, running], NOW)?.id).toBe('run');
  });

  it('railYears 与 tripsInYear', () => {
    const trips = [trip({ depDate: '2025-01-01' }), trip({ id: 'x', depDate: '2026-01-01' })];
    expect(railYears(trips)).toEqual([2026, 2025]);
    expect(tripsInYear(trips, 2025)).toHaveLength(1);
    expect(tripsInYear(trips, 'all')).toHaveLength(2);
  });
});

describe('trainModel 数据兼容', () => {
  it('旧数据无车型可读，新数据保留车型', () => {
    const legacy = validateTrainTrip({
      id: 'old',
      trainNo: 'g1',
      fromStation: '上海虹桥',
      toStation: '杭州东',
      depDate: '2026-01-01',
      depTime: '9:00',
      arrDate: '2026-01-01',
      arrTime: '10:00',
    });
    expect(legacy?.trainModel).toBeUndefined();
    const withModel = validateTrainTrip({
      id: 'new',
      trainNo: 'G1',
      trainModel: ' cr400af ',
      fromStation: '上海虹桥',
      toStation: '杭州东',
      depDate: '2026-01-01',
      depTime: '09:00',
      arrDate: '2026-01-01',
      arrTime: '10:00',
    });
    expect(withModel?.trainModel).toBe('CR400AF');
  });
});

describe('trainProgress / 车型统计字段', () => {
  it('按时刻估算进度与剩余', () => {
    const t = trip({ depDate: '2026-12-26', depTime: '08:28', arrDate: '2026-12-26', arrTime: '09:50' });
    const mid = new Date(2026, 11, 26, 9, 9).getTime();
    const p = trainProgress(t, mid, lookup)!;
    expect(p.percent).toBe(50);
    expect(p.remainMinutes).toBe(41);
    expect(p.remainKm).not.toBeNull();
    expect(p.remainKm!).toBeCloseTo(p.totalKm! / 2, 0);
    expect(trainProgress(t, new Date(2026, 11, 26, 7, 0).getTime(), lookup)!.percent).toBe(0);
  });

  it('车型投运年份与收藏聚合字段', () => {
    expect(trainModelIntroYear('CR400AF')).toBe(2017);
    expect(trainModelIntroYear('CRH380B')).toBe(2011);
    expect(trainModelIntroYear('UNKNOWN')).toBeNull();
    const overview = computeRailOverview(
      [trip({ id: 'x', trainModel: 'CR400BF-S' })],
      NOW,
      lookup,
    );
    expect(overview.collection[0]).toMatchObject({
      label: 'CR400BF-S',
      minutes: 60,
      lastRoute: '上海虹桥 → 杭州东',
    });
  });
});
