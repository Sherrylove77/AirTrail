import { describe, expect, it } from 'vitest';
import {
  computeRailStats,
  groupTrainTrips,
  normalizeClock,
  trainTimeError,
  parseTrainTripStore,
  stationSuggestions,
  stubDraftFromTrainTrip,
  trainDurationMin,
  trainStatus,
  validateTrainTrip,
  blankTrainFormState,
  type TrainTrip,
} from './trainTrips';

function makeTrip(patch: Partial<TrainTrip> = {}): TrainTrip {
  return {
    id: 't1',
    trainNo: 'G1234',
    fromStation: '上海虹桥',
    toStation: '杭州东',
    depDate: '2026-12-26',
    depTime: '09:00',
    arrDate: '2026-12-26',
    arrTime: '10:00',
    createdAt: 1,
    updatedAt: 1,
    ...patch,
  };
}

const at = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
};

describe('validateTrainTrip', () => {
  it('接受合法记录并规范化车次与时间', () => {
    const trip = validateTrainTrip({ ...makeTrip(), trainNo: 'g1234', depTime: '9:05' });
    expect(trip?.trainNo).toBe('G1234');
    expect(trip?.depTime).toBe('09:05');
  });

  it('拒绝缺字段/坏日期/坏时间', () => {
    expect(validateTrainTrip(null)).toBeNull();
    expect(validateTrainTrip({ ...makeTrip(), fromStation: ' ' })).toBeNull();
    expect(validateTrainTrip({ ...makeTrip(), depDate: '2026/12/26' })).toBeNull();
    expect(validateTrainTrip({ ...makeTrip(), arrTime: '25:00' })).toBeNull();
  });

  it('提醒提前量非正数归 null，reminderId 保留字符串', () => {
    const trip = validateTrainTrip({ ...makeTrip(), reminderLeadMin: 0, reminderId: 'n1' });
    expect(trip?.reminderLeadMin).toBeNull();
    expect(trip?.reminderId).toBe('n1');
  });
});

describe('parseTrainTripStore', () => {
  it('解析版本信封并按出发时间排序、过滤坏数据', () => {
    const later = makeTrip({ id: 'b', depDate: '2026-12-27' });
    const earlier = makeTrip({ id: 'a' });
    const list = parseTrainTripStore({ version: 1, trips: [later, { bad: true }, earlier] });
    expect(list.map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('空/异常输入返回空数组', () => {
    expect(parseTrainTripStore(null)).toEqual([]);
    expect(parseTrainTripStore({})).toEqual([]);
  });
});

describe('trainStatus / trainDurationMin', () => {
  it('按时间推导待出发/行驶中/已到达', () => {
    const trip = makeTrip();
    expect(trainStatus(trip, at('2026-12-26', '08:59'))).toBe('upcoming');
    expect(trainStatus(trip, at('2026-12-26', '09:00'))).toBe('running');
    expect(trainStatus(trip, at('2026-12-26', '09:59'))).toBe('running');
    expect(trainStatus(trip, at('2026-12-26', '10:00'))).toBe('arrived');
  });

  it('手动取消不被时间覆盖', () => {
    const trip = makeTrip({ cancelled: true });
    expect(trainStatus(trip, at('2026-12-20', '00:00'))).toBe('cancelled');
    expect(trainStatus(trip, at('2027-01-01', '00:00'))).toBe('cancelled');
  });

  it('跨夜车次时长正确，到达不晚于出发返回 null', () => {
    const overnight = makeTrip({ depTime: '23:30', arrDate: '2026-12-27', arrTime: '00:45' });
    expect(trainDurationMin(overnight)).toBe(75);
    expect(trainDurationMin(makeTrip({ arrTime: '09:00' }))).toBeNull();
  });
});

describe('groupTrainTrips', () => {
  it('待出发升序、已完成降序，取消归已完成', () => {
    const now = at('2026-12-26', '12:00');
    const doneOld = makeTrip({ id: 'old', depDate: '2026-12-20', arrDate: '2026-12-20' });
    const doneNew = makeTrip({ id: 'new', depDate: '2026-12-25', arrDate: '2026-12-25' });
    const future = makeTrip({ id: 'future', depDate: '2026-12-28', arrDate: '2026-12-28' });
    const cancelled = makeTrip({
      id: 'cancelled',
      depDate: '2026-12-29',
      arrDate: '2026-12-29',
      cancelled: true,
    });
    const groups = groupTrainTrips([doneOld, future, cancelled, doneNew], now);
    expect(groups.upcoming.map((t) => t.id)).toEqual(['future']);
    expect(groups.done.map((t) => t.id)).toEqual(['cancelled', 'new', 'old']);
  });
});

describe('stationSuggestions', () => {
  it('按次数降序提取常用站，支持子串过滤', () => {
    const trips = [
      makeTrip({ id: '1' }),
      makeTrip({ id: '2', depDate: '2026-12-20', arrDate: '2026-12-20' }),
      makeTrip({ id: '3', fromStation: '杭州东', toStation: '南京南' }),
    ];
    expect(stationSuggestions(trips, '')[0]).toBe('杭州东');
    expect(stationSuggestions(trips, '上海')).toEqual(['上海虹桥']);
    expect(stationSuggestions(trips, '不存在')).toEqual([]);
  });
});

describe('computeRailStats', () => {
  it('只统计已到达的段数/时长/车站/路线，取消与待出发分开', () => {
    const now = at('2026-12-26', '12:00');
    const trips = [
      makeTrip({ id: '1', depDate: '2026-12-20', arrDate: '2026-12-20' }),
      makeTrip({
        id: '2',
        depDate: '2026-12-21',
        arrDate: '2026-12-21',
        arrTime: '11:30',
      }),
      makeTrip({ id: '3', depDate: '2026-12-28', arrDate: '2026-12-28' }),
      makeTrip({ id: '4', cancelled: true }),
    ];
    const stats = computeRailStats(trips, now);
    expect(stats.completedCount).toBe(2);
    expect(stats.upcomingCount).toBe(1);
    expect(stats.cancelledCount).toBe(1);
    expect(stats.totalMinutes).toBe(60 + 150);
    expect(stats.stationCount).toBe(2);
    expect(stats.routes[0]).toMatchObject({ route: '上海虹桥 → 杭州东', count: 2 });
    expect(stats.longest?.minutes).toBe(150);
  });
});

describe('stubDraftFromTrainTrip', () => {
  it('生成火车票根草稿并带来源标记去重', () => {
    const draft = stubDraftFromTrainTrip(
      makeTrip({ seat: '5车12F', price: '¥73', companions: 'Emma', note: '去看雪' }),
    );
    expect(draft.kind).toBe('train');
    expect(draft.title).toBe('上海虹桥 → 杭州东');
    expect(draft.subtitle).toBe('G1234');
    expect(draft.template).toBe('paper');
    expect(draft.sourceTripId).toBe('train:t1');
    expect(draft.seat).toBe('5车12F');
    expect(draft.memory).toBe('去看雪');
  });
});

describe('normalizeClock / trainTimeError', () => {
  it('规范化时间并拒绝非法钟面', () => {
    expect(normalizeClock('9:05')).toBe('09:05');
    expect(normalizeClock('23:59')).toBe('23:59');
    expect(normalizeClock('24:00')).toBeNull();
    expect(normalizeClock('09:60')).toBeNull();
    expect(normalizeClock('')).toBeNull();
  });

  it('同日到达晚于出发合法', () => {
    expect(
      trainTimeError({ depDate: '2026-12-26', depTime: '09:00', arrDate: '2026-12-26', arrTime: '10:05' }),
    ).toBeNull();
  });

  it('同日到达不晚于出发报错并提示跨夜改次日', () => {
    const err = trainTimeError({
      depDate: '2026-12-26',
      depTime: '22:30',
      arrDate: '2026-12-26',
      arrTime: '01:15',
    });
    expect(err).toContain('次日');
  });

  it('跨天到达合法', () => {
    expect(
      trainTimeError({ depDate: '2026-12-26', depTime: '22:30', arrDate: '2026-12-27', arrTime: '01:15' }),
    ).toBeNull();
  });

  it('未选时间提示选择', () => {
    expect(
      trainTimeError({ depDate: '2026-12-26', depTime: '', arrDate: '2026-12-26', arrTime: '10:00' }),
    ).toContain('出发时间');
  });
});

describe('blankTrainFormState（添加保存后清空）', () => {
  it('全部字段回到空白：时间与车型不残留，日期回今天，提醒回默认', () => {
    const blank = blankTrainFormState('2026-12-26', 60);
    expect(blank).toEqual({
      trainNo: '', fromStation: '', toStation: '',
      depDate: '2026-12-26', depTime: '', arrDate: '2026-12-26', arrTime: '',
      trainModel: '', seat: '', price: '', companions: '', note: '',
      reminder: 60, cancelled: 'no',
    });
  });
});
