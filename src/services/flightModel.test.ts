import { describe, expect, it } from 'vitest';
import type { Flight } from '../types';
import {
  depDelayMin,
  diffFlights,
  flightProgress,
  isAirborne,
  mergeFlight,
  normalizeFuture,
  normalizeRealtime,
  statusInfo,
} from './flightModel';

const DEP = Date.UTC(2026, 11, 25, 1, 0); // 上海 09:00
const ARR = Date.UTC(2026, 11, 25, 3, 20); // 上海 11:20

function makeFlight(patch: Partial<Flight> = {}): Flight {
  return {
    flightIata: 'CA1831',
    date: '2026-12-25',
    status: 'scheduled',
    dep: { iata: 'SHA', timezone: 'Asia/Shanghai', scheduled: DEP, gate: 'A12', terminal: 'T2' },
    arr: { iata: 'PEK', timezone: 'Asia/Shanghai', scheduled: ARR, gate: 'C08', terminal: 'T3' },
    durationMin: 140,
    live: null,
    aircraft: null,
    source: 'realtime',
    fetchedAt: DEP - 3600000,
    ...patch,
  };
}

describe('normalizeRealtime', () => {
  it('按机场时区解释钟面时间，并补全机场信息', () => {
    const flight = normalizeRealtime({
      flight_date: '2026-12-25',
      flight_status: 'scheduled',
      departure: {
        iata: 'SHA',
        timezone: 'Asia/Shanghai',
        terminal: 'T2',
        gate: 'A12',
        scheduled: '2026-12-25T09:00:00+00:00',
      },
      arrival: {
        iata: 'PEK',
        timezone: 'Asia/Shanghai',
        scheduled: '2026-12-25T11:20:00+00:00',
      },
      airline: { name: 'Air China', iata: 'CA' },
      flight: { iata: 'ca1831', number: '1831' },
    });
    expect(flight).not.toBeNull();
    expect(flight?.flightIata).toBe('CA1831');
    expect(flight?.dep.scheduled).toBe(DEP);
    expect(flight?.arr.scheduled).toBe(ARR);
    expect(flight?.durationMin).toBe(140);
    expect(flight?.date).toBe('2026-12-25');
    expect(flight?.dep.city).toContain('Shanghai');
  });

  it('只有延误分钟数时补出预计时间', () => {
    const flight = normalizeRealtime({
      flight_status: 'scheduled',
      departure: {
        iata: 'SHA',
        timezone: 'Asia/Shanghai',
        scheduled: '2026-12-25T09:00:00+00:00',
        delay: 40,
      },
      arrival: {
        iata: 'PEK',
        timezone: 'Asia/Shanghai',
        scheduled: '2026-12-25T11:20:00+00:00',
      },
      flight: { iata: 'CA1831' },
    });
    expect(flight?.dep.estimated).toBe(DEP + 40 * 60000);
    expect(flight && depDelayMin(flight)).toBe(40);
  });

  it('缺航班号或机场时返回 null', () => {
    expect(normalizeRealtime({ flight: {}, departure: { iata: 'SHA' }, arrival: { iata: 'PEK' } })).toBeNull();
    expect(normalizeRealtime({ flight: { iata: 'CA1831' } })).toBeNull();
  });
});

describe('normalizeFuture', () => {
  it('跨夜航班时长按次日到达计算', () => {
    const flight = normalizeFuture(
      {
        departure: { iataCode: 'SHA', scheduledTime: '23:30' },
        arrival: { iataCode: 'PEK', scheduledTime: '01:50' },
        flight: { iataNumber: 'MU5101' },
      },
      '2027-01-10',
    );
    expect(flight?.durationMin).toBe(140);
    expect(flight?.status).toBe('scheduled');
    expect(flight?.source).toBe('future');
  });
});

describe('mergeFlight', () => {
  it('新快照缺失的字段保留旧值', () => {
    const prev = makeFlight({
      aircraft: { registration: 'B-1234', typeCode: 'A359' },
      live: {
        lat: 35,
        lng: 119,
        altitudeM: 10000,
        speedKmh: 850,
        heading: 320,
        verticalRate: 0,
        onGround: false,
        updatedAt: DEP,
        source: 'adsb.lol',
      },
    });
    const next = makeFlight({ status: 'active', dep: { iata: 'SHA', timezone: 'Asia/Shanghai', scheduled: DEP } });
    const merged = mergeFlight(prev, next);
    expect(merged.status).toBe('active');
    expect(merged.dep.gate).toBe('A12'); // 新快照没给登机口，保留旧的
    expect(merged.aircraft?.registration).toBe('B-1234');
    expect(merged.live?.lat).toBe(35);
  });

  it('没有旧快照时直接用新快照', () => {
    const next = makeFlight();
    expect(mergeFlight(null, next)).toBe(next);
  });
});

describe('diffFlights', () => {
  it('登机口变化会被报告', () => {
    const prev = makeFlight();
    const next = makeFlight({ dep: { ...prev.dep, gate: 'B03' } });
    const changes = diffFlights(prev, next);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ field: 'depGate', from: 'A12', to: 'B03' });
  });

  it('首次公布登机口不算变更', () => {
    const prev = makeFlight({ dep: { iata: 'SHA', timezone: 'Asia/Shanghai', scheduled: DEP } });
    const next = makeFlight();
    expect(diffFlights(prev, next)).toEqual([]);
  });

  it('起飞时间变化超过 5 分钟才报告', () => {
    const prev = makeFlight();
    const small = makeFlight({ dep: { ...prev.dep, estimated: DEP + 3 * 60000 } });
    expect(diffFlights(prev, small)).toEqual([]);
    const big = makeFlight({ dep: { ...prev.dep, estimated: DEP + 30 * 60000 } });
    expect(diffFlights(prev, big).map((c) => c.field)).toContain('depTime');
  });

  it('取消会被报告，演示数据不参与对比', () => {
    const prev = makeFlight();
    expect(diffFlights(prev, makeFlight({ status: 'cancelled' })).map((c) => c.field)).toContain('status');
    expect(diffFlights(makeFlight({ source: 'demo' }), makeFlight({ status: 'cancelled' }))).toEqual([]);
    expect(diffFlights(null, prev)).toEqual([]);
  });
});

describe('isAirborne / flightProgress / statusInfo', () => {
  it('active 状态视为飞行中，进度按时间比例', () => {
    const flight = makeFlight({ status: 'active' });
    const mid = DEP + (ARR - DEP) / 2;
    expect(isAirborne(flight, mid)).toBe(true);
    expect(flightProgress(flight, mid)).toBeCloseTo(0.5, 5);
    expect(flightProgress(flight, ARR + 3600000)).toBe(1);
  });

  it('scheduled 在起降时间之间也视为飞行中', () => {
    const flight = makeFlight();
    expect(isAirborne(flight, DEP + 60000)).toBe(true);
    expect(isAirborne(flight, DEP - 60000)).toBe(false);
    expect(flightProgress(flight, DEP + 60000)).toBe(0);
    expect(flightProgress(makeFlight({ status: 'landed' }), ARR)).toBe(1);
  });

  it('延误文案分档', () => {
    const onTime = makeFlight();
    expect(statusInfo(onTime, DEP - 3600000).text).toBe('准点');
    const delayed = makeFlight({ dep: { ...onTime.dep, delayMin: 45 } });
    expect(statusInfo(delayed, DEP - 3600000)).toEqual({ text: '延误 45 分', tone: 'bad' });
    expect(statusInfo(makeFlight({ status: 'cancelled' })).text).toBe('已取消');
  });
});
