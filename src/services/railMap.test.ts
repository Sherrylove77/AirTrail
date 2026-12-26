import { describe, expect, it } from 'vitest';
import { buildRailMapData } from './railMap';
import type { StationCoord } from './stations';
import type { TrainTrip } from './trainTrips';

const COORDS: Record<string, StationCoord> = {
  上海虹桥: { name: '上海虹桥', lat: 31.19, lng: 121.32 },
  杭州东: { name: '杭州东', lat: 30.29, lng: 120.21 },
  南京南: { name: '南京南', lat: 31.97, lng: 118.8 },
};
const lookup = (name: string) => COORDS[name] ?? null;

let seq = 0;
function trip(partial: Partial<TrainTrip>): TrainTrip {
  seq += 1;
  return {
    id: `t${seq}`,
    trainNo: 'G1',
    fromStation: '上海虹桥',
    toStation: '杭州东',
    depDate: '2026-12-20',
    depTime: '09:00',
    arrDate: '2026-12-20',
    arrTime: '10:00',
    createdAt: seq,
    updatedAt: seq,
    ...partial,
  };
}

const NOW = new Date(2026, 11, 26, 12, 0).getTime();

describe('buildRailMapData', () => {
  it('已完成路线聚合往返并计数，站点到访次数累加', () => {
    const data = buildRailMapData(
      [
        trip({}),
        trip({ fromStation: '杭州东', toStation: '上海虹桥', depDate: '2026-12-21', arrDate: '2026-12-21' }),
        trip({ toStation: '南京南', depDate: '2026-12-22', arrDate: '2026-12-22' }),
      ],
      NOW,
      lookup,
    );
    expect(data.routes).toHaveLength(2);
    const shHz = data.routes.find((r) => r.count === 2);
    expect(shHz).toBeTruthy();
    expect(shHz?.upcoming).toBe(false);
    const sh = data.stations.find((s) => s.name === '上海虹桥');
    expect(sh?.visits).toBe(3);
    expect(data.unlocated).toEqual([]);
  });

  it('待出发段单独成虚线路线，不计到访次数', () => {
    const data = buildRailMapData(
      [trip({ depDate: '2027-01-05', arrDate: '2027-01-05' })],
      NOW,
      lookup,
    );
    expect(data.routes).toHaveLength(1);
    expect(data.routes[0].upcoming).toBe(true);
    expect(data.stations.every((s) => s.visits === 0)).toBe(true);
    expect(data.stations).toHaveLength(2);
  });

  it('坐标未覆盖的站跳过画线并计入 unlocated，另一端仍显示', () => {
    const data = buildRailMapData(
      [trip({ toStation: '不存在站' })],
      NOW,
      lookup,
    );
    expect(data.routes).toEqual([]);
    expect(data.unlocated).toEqual(['不存在站']);
    expect(data.stations.map((s) => s.name)).toEqual(['上海虹桥']);
  });

  it('取消段不进地图；同站起讫不画线', () => {
    const data = buildRailMapData(
      [trip({ cancelled: true }), trip({ toStation: '上海虹桥' })],
      NOW,
      lookup,
    );
    expect(data.routes).toEqual([]);
    expect(data.stations.map((s) => s.name)).toEqual(['上海虹桥']);
  });

  it('行驶中段生成按时刻插值的估算位置标记', () => {
    // NOW = 2026-12-26 12:00，11:00 出发 13:00 到达 → 正好一半
    const data = buildRailMapData(
      [trip({ trainNo: 'G99', depDate: '2026-12-26', depTime: '11:00', arrDate: '2026-12-26', arrTime: '13:00' })],
      NOW,
      lookup,
    );
    expect(data.running).toHaveLength(1);
    expect(data.running[0].trainNo).toBe('G99');
    expect(data.running[0].percent).toBe(50);
    expect(data.running[0].lat).toBeCloseTo((31.19 + 30.29) / 2, 5);
    expect(data.running[0].lng).toBeCloseTo((121.32 + 120.21) / 2, 5);
    // 已完成/待出发不生成标记
    expect(buildRailMapData([trip({})], NOW, lookup).running).toEqual([]);
  });

  it('默认坐标表能定位主要车站', () => {
    const data = buildRailMapData([trip({})], NOW);
    expect(data.routes).toHaveLength(1);
    expect(data.routes[0].from.lat).toBeGreaterThan(30);
    expect(data.unlocated).toEqual([]);
  });
});
