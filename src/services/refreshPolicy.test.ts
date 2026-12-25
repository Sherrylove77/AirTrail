import { describe, expect, it } from 'vitest';
import { stagedRefreshIntervalMin } from './refreshPolicy';

const HOUR = 3600000;
const MIN = 60000;
// 起飞 12:00，到达 15:00（相对毫秒）
const DEP = 12 * HOUR;
const ARR = 15 * HOUR;

describe('stagedRefreshIntervalMin', () => {
  it('窗口外不自动刷新', () => {
    expect(stagedRefreshIntervalMin(DEP - 6 * HOUR - 1, DEP, ARR, 0, 15)).toBeNull();
    expect(stagedRefreshIntervalMin(ARR + 2 * HOUR + 1, DEP, ARR, ARR, 15)).toBeNull();
  });

  it('起飞前 6–2 小时每 60 分钟', () => {
    expect(stagedRefreshIntervalMin(DEP - 6 * HOUR, DEP, ARR, 0, 15)).toBe(60);
    expect(stagedRefreshIntervalMin(DEP - 2 * HOUR - MIN, DEP, ARR, 0, 15)).toBe(60);
  });

  it('起飞前 2 小时至起飞每 30 分钟', () => {
    expect(stagedRefreshIntervalMin(DEP - 2 * HOUR, DEP, ARR, 0, 15)).toBe(30);
    expect(stagedRefreshIntervalMin(DEP - MIN, DEP, ARR, 0, 15)).toBe(30);
  });

  it('飞行中每 15 分钟（含起飞与到达时刻）', () => {
    expect(stagedRefreshIntervalMin(DEP, DEP, ARR, DEP, 15)).toBe(15);
    expect(stagedRefreshIntervalMin(ARR, DEP, ARR, DEP, 15)).toBe(15);
  });

  it('过到达且快照取于到达之前：立即确认终局', () => {
    expect(stagedRefreshIntervalMin(ARR + MIN, DEP, ARR, ARR - 10 * MIN, 15)).toBe(0);
    expect(stagedRefreshIntervalMin(ARR + 2 * HOUR, DEP, ARR, ARR - 10 * MIN, 15)).toBe(0);
  });

  it('过到达且已确认过：30 分钟低频跟进到窗口结束', () => {
    expect(stagedRefreshIntervalMin(ARR + MIN, DEP, ARR, ARR + MIN, 15)).toBe(30);
    expect(stagedRefreshIntervalMin(ARR + 2 * HOUR, DEP, ARR, ARR + MIN, 15)).toBe(30);
  });

  it('用户设置是最短间隔下限：选 30/60 更省额度', () => {
    expect(stagedRefreshIntervalMin(DEP + HOUR, DEP, ARR, DEP, 30)).toBe(30);
    expect(stagedRefreshIntervalMin(DEP + HOUR, DEP, ARR, DEP, 60)).toBe(60);
    expect(stagedRefreshIntervalMin(DEP - 3 * HOUR, DEP, ARR, 0, 30)).toBe(60);
  });

  it('用户关闭（0）时任何阶段都不自动刷新', () => {
    expect(stagedRefreshIntervalMin(DEP + HOUR, DEP, ARR, DEP, 0)).toBeNull();
    expect(stagedRefreshIntervalMin(ARR + MIN, DEP, ARR, ARR - MIN, 0)).toBeNull();
  });
});
