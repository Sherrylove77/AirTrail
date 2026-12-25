import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatAgo,
  formatClock,
  formatCountdown,
  formatDateLabel,
  formatDuration,
  wallClockToEpoch,
  wallClockToMinutes,
  zoneOffsetMs,
} from './time';

describe('addDays / diffDays', () => {
  it('跨月、跨年、闰年都正确', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-25', 0)).toBe('2026-12-25');
  });

  it('diffDays 是 a - b', () => {
    expect(diffDays('2026-12-26', '2026-12-25')).toBe(1);
    expect(diffDays('2026-12-25', '2026-12-26')).toBe(-1);
    expect(diffDays('2027-01-01', '2026-12-25')).toBe(7);
  });
});

describe('formatClock / formatDateLabel', () => {
  it('按指定时区格式化', () => {
    const epoch = Date.UTC(2026, 11, 24, 11, 0); // UTC 11:00 = 上海 19:00
    expect(formatClock(epoch, 'Asia/Shanghai')).toBe('19:00');
    expect(formatClock(epoch, 'UTC')).toBe('11:00');
  });

  it('空值返回占位符', () => {
    expect(formatClock(null)).toBe('--:--');
    expect(formatClock(undefined)).toBe('--:--');
  });

  it('日期标签带星期', () => {
    expect(formatDateLabel('2026-12-25')).toBe('12月25日 周五');
  });
});

describe('wallClockToEpoch', () => {
  it('把机场当地钟面时间换算成时间戳', () => {
    expect(wallClockToEpoch('2026-12-24T19:00:00', 'Asia/Shanghai')).toBe(
      Date.UTC(2026, 11, 24, 11, 0),
    );
  });

  it('夏令时前后偏移不同（纽约冬 -5、夏 -4）', () => {
    expect(wallClockToEpoch('2026-01-15T12:00:00', 'America/New_York')).toBe(
      Date.UTC(2026, 0, 15, 17, 0),
    );
    expect(wallClockToEpoch('2026-07-15T12:00:00', 'America/New_York')).toBe(
      Date.UTC(2026, 6, 15, 16, 0),
    );
  });

  it('无时区时按 UTC 解释，非法输入返回 null', () => {
    expect(wallClockToEpoch('2026-12-24T19:00:00')).toBe(Date.UTC(2026, 11, 24, 19, 0));
    expect(wallClockToEpoch('not-a-date', 'Asia/Shanghai')).toBeNull();
    expect(wallClockToEpoch(null)).toBeNull();
    expect(wallClockToEpoch('')).toBeNull();
  });

  it('zoneOffsetMs 与 wallClockToEpoch 互逆', () => {
    const epoch = Date.UTC(2026, 11, 24, 11, 0);
    expect(zoneOffsetMs(epoch, 'Asia/Shanghai')).toBe(8 * 3600000);
    expect(zoneOffsetMs(epoch, 'UTC')).toBe(0);
  });
});

describe('wallClockToMinutes', () => {
  it('解析 HH:mm', () => {
    expect(wallClockToMinutes('09:15')).toBe(555);
    expect(wallClockToMinutes('9:05')).toBe(545);
    expect(wallClockToMinutes('00:00')).toBe(0);
  });

  it('非法输入返回 null', () => {
    expect(wallClockToMinutes(null)).toBeNull();
    expect(wallClockToMinutes('')).toBeNull();
    expect(wallClockToMinutes('abc')).toBeNull();
  });
});

describe('formatDuration / formatCountdown / formatAgo', () => {
  it('时长文案', () => {
    expect(formatDuration(45)).toBe('45分钟');
    expect(formatDuration(120)).toBe('2小时');
    expect(formatDuration(135)).toBe('2小时15分');
    expect(formatDuration(0)).toBe('--');
    expect(formatDuration(null)).toBe('--');
  });

  it('倒计时文案', () => {
    expect(formatCountdown(30 * 60000)).toBe('30分钟');
    expect(formatCountdown(90 * 60000)).toBe('1小时30分');
    expect(formatCountdown(26 * 3600000)).toBe('1天2小时');
    expect(formatCountdown(-1000)).toBe('0分钟');
  });

  it('相对时间文案', () => {
    const now = Date.UTC(2026, 11, 25, 12, 0);
    expect(formatAgo(null, now)).toBe('从未');
    expect(formatAgo(now - 10 * 1000, now)).toBe('刚刚');
    expect(formatAgo(now - 5 * 60000, now)).toBe('5 分钟前');
    expect(formatAgo(now - 3 * 3600000, now)).toBe('3 小时前');
    expect(formatAgo(now - 2 * 86400000, now)).toBe('2 天前');
  });
});
