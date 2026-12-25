import { describe, expect, it } from 'vitest';
import { bearingDeg, boxAround, clamp01, greatCirclePath, haversineKm, interpolate } from './geo';

const SHA = { lat: 31.1981, lng: 121.3343 };
const PEK = { lat: 40.0773, lng: 116.5967 };

describe('haversineKm', () => {
  it('同一点距离为 0', () => {
    expect(haversineKm(SHA, SHA)).toBe(0);
  });

  it('赤道上 1 度经度约 111.2 km', () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.19, 1);
  });

  it('上海虹桥到北京首都约 1100 km', () => {
    const km = haversineKm(SHA, PEK);
    expect(km).toBeGreaterThan(1050);
    expect(km).toBeLessThan(1150);
  });
});

describe('bearingDeg', () => {
  it('正北 0 度、正东 90 度', () => {
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(0, 5);
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90, 5);
  });

  it('上海飞北京大致向西北', () => {
    const deg = bearingDeg(SHA, PEK);
    expect(deg).toBeGreaterThan(300);
    expect(deg).toBeLessThan(360);
  });
});

describe('interpolate / greatCirclePath', () => {
  it('端点与中点', () => {
    expect(interpolate(SHA, PEK, 0)).toEqual(SHA);
    const end = interpolate(SHA, PEK, 1);
    expect(end.lat).toBeCloseTo(PEK.lat, 5);
    expect(end.lng).toBeCloseTo(PEK.lng, 5);
    const mid = interpolate(SHA, PEK, 0.5);
    expect(mid.lat).toBeGreaterThan(SHA.lat);
    expect(mid.lat).toBeLessThan(PEK.lat);
  });

  it('路径点数 = segments + 1', () => {
    expect(greatCirclePath(SHA, PEK, 10)).toHaveLength(11);
    expect(greatCirclePath(SHA, PEK)).toHaveLength(65);
  });
});

describe('boxAround / clamp01', () => {
  it('包围盒不超出经纬度范围', () => {
    expect(boxAround({ lat: 89, lng: 179 }, 5)).toEqual({
      minLat: 84,
      maxLat: 90,
      minLng: 174,
      maxLng: 180,
    });
  });

  it('clamp01 夹在 0-1', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.5)).toBe(0.5);
    expect(clamp01(1.5)).toBe(1);
  });
});
