import { describe, expect, it } from 'vitest';
import type { Flight } from '../types';
import {
  depDelayMin,
  diffFlights,
  effectiveStatus,
  flightProgress,
  isAirborne,
  mergeFlight,
  normalizeFuture,
  normalizeRealtime,
  statusInfo,
  tripHint,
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
    expect(flightProgress(flight, DEP + 60000)).toBeCloseTo(1 / 140, 5);
    expect(flightProgress(makeFlight({ status: 'landed' }), ARR)).toBe(1);
  });

  it('原始状态停留在 active 但已过到达时间时按已到达处理', () => {
    const flight = makeFlight({ status: 'active' });
    const after = ARR + 30 * 60000;
    expect(effectiveStatus(flight, after)).toBe('landed');
    expect(isAirborne(flight, after)).toBe(false);
    expect(flightProgress(flight, after)).toBe(1);
    expect(statusInfo(flight, after)).toEqual({ text: '已到达', tone: 'ok' });
    expect(tripHint(flight, after)).toContain('已到达');
  });

  it('scheduled 已过到达时间按已到达，取消不被时间推导覆盖', () => {
    const after = ARR + 60000;
    expect(effectiveStatus(makeFlight(), after)).toBe('landed');
    expect(effectiveStatus(makeFlight({ status: 'cancelled' }), after)).toBe('cancelled');
    expect(effectiveStatus(makeFlight({ status: 'diverted' }), after)).toBe('diverted');
  });

  it('预计到达晚于计划时以预计到达为准', () => {
    const flight = makeFlight({
      status: 'active',
      arr: { iata: 'PEK', timezone: 'Asia/Shanghai', scheduled: ARR, estimated: ARR + 60 * 60000 },
    });
    expect(effectiveStatus(flight, ARR + 30 * 60000)).toBe('active');
    expect(effectiveStatus(flight, ARR + 60 * 60000)).toBe('landed');
  });

  it('已过预计到达但新鲜位置仍在空中时保持飞行中', () => {
    const after = ARR + 30 * 60000;
    const flight = makeFlight({
      status: 'active',
      live: {
        lat: 39.5,
        lng: 116.5,
        altitudeM: 3000,
        speedKmh: 500,
        heading: 320,
        verticalRate: -5,
        onGround: false,
        updatedAt: after - 60000,
        source: 'adsb.lol',
      },
    });
    expect(effectiveStatus(flight, after)).toBe('active');
    expect(isAirborne(flight, after)).toBe(true);
    expect(statusInfo(flight, after).text).toBe('飞行中');
  });

  it('新鲜位置显示已在目的地落地时提前按已到达处理', () => {
    const before = ARR - 10 * 60000;
    const flight = makeFlight({
      status: 'active',
      arr: { iata: 'PEK', timezone: 'Asia/Shanghai', scheduled: ARR, lat: 40.0799, lng: 116.6031 },
      live: {
        lat: 40.0799,
        lng: 116.6031,
        altitudeM: 0,
        speedKmh: 20,
        heading: 180,
        verticalRate: 0,
        onGround: true,
        updatedAt: before - 60000,
        source: 'adsb.lol',
      },
    });
    expect(effectiveStatus(flight, before)).toBe('landed');
  });

  it('延误文案分档', () => {
    const onTime = makeFlight();
    expect(statusInfo(onTime, DEP - 3600000).text).toBe('准点');
    const delayed = makeFlight({ dep: { ...onTime.dep, delayMin: 45 } });
    expect(statusInfo(delayed, DEP - 3600000)).toEqual({ text: '延误 45 分', tone: 'bad' });
    expect(statusInfo(makeFlight({ status: 'cancelled' })).text).toBe('已取消');
  });
});
