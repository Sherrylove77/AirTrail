const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

interface DateParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
}

function partsInZone(epochMs: number, tz?: string | null): DateParts {
  const opts: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  };
  if (tz) opts.timeZone = tz;
  const list = new Intl.DateTimeFormat('en-CA', opts).formatToParts(new Date(epochMs));
  const get = (type: string) => list.find((p) => p.type === type)?.value ?? '';
  const hour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: hour === '24' ? '00' : hour,
    minute: get('minute'),
  };
}

function localParts(epochMs: number): DateParts {
  const d = new Date(epochMs);
  return {
    year: `${d.getFullYear()}`,
    month: pad2(d.getMonth() + 1),
    day: pad2(d.getDate()),
    hour: pad2(d.getHours()),
    minute: pad2(d.getMinutes()),
  };
}

/** 把时间戳格式化为指定时区（缺省为设备时区）的 HH:mm */
export function formatClock(epochMs?: number | null, tz?: string | null): string {
  if (epochMs == null || !Number.isFinite(epochMs)) return '--:--';
  try {
    const p = partsInZone(epochMs, tz);
    return `${p.hour}:${p.minute}`;
  } catch {
    const p = localParts(epochMs);
    return `${p.hour}:${p.minute}`;
  }
}

/** 把时间戳格式化为指定时区（缺省为设备时区）的 YYYY-MM-DD */
export function formatDateInZone(epochMs: number, tz?: string | null): string {
  try {
    const p = partsInZone(epochMs, tz);
    return `${p.year}-${p.month}-${p.day}`;
  } catch {
    const p = localParts(epochMs);
    return `${p.year}-${p.month}-${p.day}`;
  }
}

export function deviceToday(): string {
  return formatDateInZone(Date.now());
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseDateStr(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/** a - b，单位：天 */
export function diffDays(a: string, b: string): number {
  return Math.round((parseDateStr(a).getTime() - parseDateStr(b).getTime()) / 86400000);
}

export function formatDateLabel(dateStr: string): string {
  const dt = parseDateStr(dateStr);
  return `${dt.getUTCMonth() + 1}月${dt.getUTCDate()}日 ${WEEKDAYS[dt.getUTCDay()]}`;
}

export function formatDuration(minutes?: number | null): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return '--';
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}分钟`;
  return r === 0 ? `${h}小时` : `${h}小时${r}分`;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  if (d > 0) return `${d}天${h}小时`;
  if (h > 0) return `${h}小时${m}分`;
  return `${m}分钟`;
}

export function formatAgo(ts?: number | null, now: number = Date.now()): string {
  if (!ts) return '从未';
  const s = Math.round((now - ts) / 1000);
  if (s < 45) return '刚刚';
  if (s < 3600) return `${Math.round(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.round(s / 3600)} 小时前`;
  return `${Math.round(s / 86400)} 天前`;
}

/** 某时区在指定时刻相对 UTC 的偏移（毫秒），例如 Asia/Shanghai 为 +8 小时 */
export function zoneOffsetMs(epochMs: number, tz: string): number {
  try {
    const list = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(epochMs));
    const get = (type: string) => Number(list.find((p) => p.type === type)?.value ?? 0);
    const hour = get('hour') === 24 ? 0 : get('hour');
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
    return Math.round((asUtc - epochMs) / 60000) * 60000;
  } catch {
    return 0;
  }
}

/**
 * 把"某时区的钟面时间"（如 2026-12-24T19:00:00）换算成时间戳。
 * aviationstack 的时间字段虽然带 +00:00 后缀，但数值是机场当地时间，需要按机场时区解释。
 */
export function wallClockToEpoch(iso?: string | null, tz?: string | null): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(iso.trim());
  if (!m) return null;
  const wall = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    m[6] ? Number(m[6]) : 0,
  );
  if (!tz) return wall;
  // 先按该时刻的偏移估算一次，再用估算结果校正一次，覆盖夏令时切换边界
  const first = wall - zoneOffsetMs(wall, tz);
  return wall - zoneOffsetMs(first, tz);
}

/** "09:15" → 555；非法输入返回 null */
export function wallClockToMinutes(hhmm?: string | null): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}
