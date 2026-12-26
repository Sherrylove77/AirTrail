import { describe, expect, it, vi } from 'vitest';
import type { Trip } from '../types';
import {
  filterStubs,
  groupStubsByYear,
  maskSecret,
  parseTicketStubStore,
  stubDraftFromTrip,
  stubYears,
  validateTicketStub,
  type TicketStub,
} from './ticketStubs';

// ticketStubs 经 flightModel 依赖接口层，单测里 mock 掉
vi.mock('./aviationstack', () => ({
  searchRealtime: vi.fn(async () => []),
  futureDepartures: vi.fn(async () => []),
}));

function makeStub(patch: Partial<TicketStub> = {}): TicketStub {
  return {
    id: 's1',
    kind: 'train',
    title: '上海 → 杭州',
    date: '2026-12-20',
    time: '09:30',
    template: 'paper',
    createdAt: 1000,
    updatedAt: 1000,
    ...patch,
  };
}

describe('validateTicketStub', () => {
  it('保留合法字段并清洗空白', () => {
    const stub = validateTicketStub({ ...makeStub(), title: '  上海 → 杭州  ', venue: '  ' });
    expect(stub?.title).toBe('上海 → 杭州');
    expect(stub?.venue).toBeUndefined();
  });

  it('拒绝缺 id/标题/合法日期', () => {
    expect(validateTicketStub({ ...makeStub(), id: '' })).toBeNull();
    expect(validateTicketStub({ ...makeStub(), title: ' ' })).toBeNull();
    expect(validateTicketStub({ ...makeStub(), date: '2026/12/20' })).toBeNull();
    expect(validateTicketStub(null)).toBeNull();
  });

  it('非法票种/模板/时间/主色回退默认值', () => {
    const stub = validateTicketStub({
      ...makeStub(),
      kind: 'rocket',
      template: 'official-12306',
      time: '9点半',
      accentColor: 'red',
    });
    expect(stub?.kind).toBe('other');
    expect(stub?.template).toBe('minimal');
    expect(stub?.time).toBeUndefined();
    expect(stub?.accentColor).toBeUndefined();
  });
});

describe('parseTicketStubStore', () => {
  it('解析版本信封并按日期降序', () => {
    const stubs = parseTicketStubStore({
      version: 1,
      stubs: [makeStub({ id: 'a', date: '2025-01-01' }), makeStub({ id: 'b', date: '2026-06-01' })],
    });
    expect(stubs.map((s) => s.id)).toEqual(['b', 'a']);
  });

  it('损坏数据返回空数组', () => {
    expect(parseTicketStubStore(null)).toEqual([]);
    expect(parseTicketStubStore({ stubs: 'nope' })).toEqual([]);
  });
});

describe('分组与筛选', () => {
  const stubs = [
    makeStub({ id: 'a', kind: 'train', date: '2026-12-20' }),
    makeStub({ id: 'b', kind: 'movie', date: '2026-03-01', template: 'minimal' }),
    makeStub({ id: 'c', kind: 'flight', date: '2025-08-15', template: 'emerald' }),
  ];

  it('年份降序', () => {
    expect(stubYears(stubs)).toEqual([2026, 2025]);
  });

  it('按年份分组', () => {
    const groups = groupStubsByYear(stubs);
    expect(groups.map((g) => g.year)).toEqual([2026, 2025]);
    expect(groups[0].stubs.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('票种+年份筛选', () => {
    expect(filterStubs(stubs, 'movie', 'all').map((s) => s.id)).toEqual(['b']);
    expect(filterStubs(stubs, 'all', 2025).map((s) => s.id)).toEqual(['c']);
    expect(filterStubs(stubs, 'train', 2025)).toEqual([]);
  });
});

describe('maskSecret', () => {
  it('长编号保留首尾各 2 位', () => {
    expect(maskSecret('E123456789')).toBe('E1••• •••89');
  });
  it('短编号全打码，空值返回 undefined', () => {
    expect(maskSecret('12345')).toBe('••• •••');
    expect(maskSecret(undefined)).toBeUndefined();
  });
});

describe('stubDraftFromTrip', () => {
  const trip: Trip = {
    id: 't1',
    flightIata: 'CA1831',
    date: '2026-12-25',
    createdAt: 1000,
    flight: {
      flightIata: 'CA1831',
      airlineName: '中国国际航空',
      date: '2026-12-25',
      status: 'landed',
      dep: { iata: 'SHA', city: '上海', scheduledLocal: '08:30' },
      arr: { iata: 'PEK', city: '北京' },
      source: 'manual',
      fetchedAt: 900,
    },
    changes: [],
    cabin: 'Y',
    seat: '20A',
  };

  it('从行程生成航班票根草稿', () => {
    const draft = stubDraftFromTrip(trip);
    expect(draft?.kind).toBe('flight');
    expect(draft?.title).toBe('上海 → 北京');
    expect(draft?.subtitle).toContain('CA1831');
    expect(draft?.time).toBe('08:30');
    expect(draft?.seat).toContain('20A');
    expect(draft?.sourceTripId).toBe('t1');
    expect(draft?.template).toBe('emerald');
  });

  it('无航班快照返回 null', () => {
    expect(stubDraftFromTrip({ ...trip, flight: null })).toBeNull();
  });
});
