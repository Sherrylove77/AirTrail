import { describe, expect, it, vi } from 'vitest';
import { normalizeAirportCode, normalizeFlightNumber } from './flightService';

// flightService 依赖 aviationstack 接口层，单测里把它 mock 掉，避免拉起存储与原生模块
// （vi.mock 会被 vitest 提升到所有 import 之前执行）
vi.mock('./aviationstack', () => ({
  searchRealtime: vi.fn(async () => []),
  futureDepartures: vi.fn(async () => []),
}));

describe('normalizeFlightNumber', () => {
  it('规范化大小写、空格和连字符', () => {
    expect(normalizeFlightNumber('ca1831')).toBe('CA1831');
    expect(normalizeFlightNumber('CA 1831')).toBe('CA1831');
    expect(normalizeFlightNumber('mu-5101')).toBe('MU5101');
    expect(normalizeFlightNumber(' 9c8888 ')).toBe('9C8888');
  });

  it('保留航班号后缀字母', () => {
    expect(normalizeFlightNumber('CA1831A')).toBe('CA1831A');
  });

  it('非法格式返回 null', () => {
    expect(normalizeFlightNumber('')).toBeNull();
    expect(normalizeFlightNumber('CA')).toBeNull();
    expect(normalizeFlightNumber('1831')).toBeNull();
    expect(normalizeFlightNumber('123456')).toBeNull();
    expect(normalizeFlightNumber('CA18311')).toBeNull();
  });
});

describe('normalizeAirportCode', () => {
  it('规范化三字码', () => {
    expect(normalizeAirportCode('sha')).toBe('SHA');
    expect(normalizeAirportCode(' PEK ')).toBe('PEK');
  });

  it('非法输入返回 null', () => {
    expect(normalizeAirportCode('SH')).toBeNull();
    expect(normalizeAirportCode('SHAA')).toBeNull();
    expect(normalizeAirportCode('S1A')).toBeNull();
    expect(normalizeAirportCode(null)).toBeNull();
    expect(normalizeAirportCode(undefined)).toBeNull();
  });
});
