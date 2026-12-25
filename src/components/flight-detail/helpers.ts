import type { TimelineRow } from '../Timeline';
import {
  arrDelayMin,
  depDelayMin,
  effectiveStatus,
  endClock,
  isAirborne,
} from '../../services/flightModel';
import { formatClock, formatDuration } from '../../services/time';
import type { Tone } from '../../theme';
import type { Flight, FlightEnd, Trip } from '../../types';

export const REMINDER_OPTIONS = [
  { label: '关闭', value: 0 },
  { label: '40 分钟', value: 40 },
  { label: '1 小时', value: 60 },
  { label: '2 小时', value: 120 },
  { label: '3 小时', value: 180 },
];

const COMPASS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

export const CABIN_OPTIONS = [
  { label: '经济舱 · Y', value: 'Y' },
  { label: '超经 · W', value: 'W' },
  { label: '商务 · C', value: 'C' },
  { label: '头等 · F', value: 'F' },
  { label: '未填', value: '' },
];

/** 登机牌上的短日期，如 Dec 13。 */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** 由航班号、日期与行程 id 推导出的定位码（PNR），仅用于展示。 */
export function pnrFor(trip: Trip): string {
  const src = `${trip.flightIata}${trip.date}${trip.id}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = 19;
  for (let i = 0; i < src.length; i += 1) {
    h = (h * 31 + src.charCodeAt(i)) % 2147483647;
  }
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    h = (h * 31 + i + 7) % 2147483647;
    out += chars[h % chars.length];
  }
  return out;
}

export function boardingTag(f: Flight, now: number = Date.now()): string {
  const status = effectiveStatus(f, now);
  if (status === 'landed') return 'FLOWN';
  if (status === 'active') return 'IN THE AIR';
  if (status === 'cancelled' || status === 'diverted' || status === 'incident') return 'CHANGED';
  return 'UPCOMING';
}

function delayText(minutes: number): string {
  if (minutes >= 5) return `晚点 ${minutes} 分`;
  if (minutes <= -5) return `提前 ${-minutes} 分`;
  return '准点';
}

function delayTone(minutes: number): Tone {
  if (minutes >= 30) return 'bad';
  if (minutes >= 5) return 'warn';
  return 'ok';
}

export function group(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function compass(heading: number): string {
  return `${Math.round(heading)}° ${COMPASS[Math.round(heading / 45) % 8]}`;
}

function placeText(end: FlightEnd): string {
  const parts = [
    end.terminal ? `航站楼 ${end.terminal}` : null,
    end.gate ? `登机口 ${end.gate}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : '待公布';
}

export function buildRows(f: Flight, now: number): TimelineRow[] {
  const rows: TimelineRow[] = [];
  const depPlanned = endClock(f.dep, 'scheduled');
  const arrPlanned = endClock(f.arr, 'scheduled');
  const depDelay = depDelayMin(f);
  const arrDelay = arrDelayMin(f);

  rows.push({ key: 'dep-plan', label: '计划起飞', time: depPlanned, note: placeText(f.dep) });

  if (f.dep.actual != null) {
    rows.push({
      key: 'dep-actual',
      label: '实际起飞',
      time: formatClock(f.dep.actual, f.dep.timezone),
      planned: Math.abs(depDelay) >= 5 ? depPlanned : undefined,
      note: delayText(depDelay),
      tone: delayTone(depDelay),
      active: true,
    });
  } else if (f.dep.estimated != null && Math.abs(depDelay) >= 5) {
    rows.push({
      key: 'dep-est',
      label: '预计起飞',
      time: formatClock(f.dep.estimated, f.dep.timezone),
      planned: depPlanned,
      note: `延误 ${depDelay} 分`,
      tone: delayTone(depDelay),
      active: true,
    });
  }

  const airborne = isAirborne(f, now);
  rows.push({
    key: 'air',
    label: airborne ? '飞行中' : '飞行',
    note: f.durationMin ? `航程约 ${formatDuration(f.durationMin)}` : undefined,
    tone: airborne ? 'info' : undefined,
    active: airborne,
  });

  if (f.arr.actual != null) {
    rows.push({
      key: 'arr-actual',
      label: '实际到达',
      time: formatClock(f.arr.actual, f.arr.timezone),
      planned: Math.abs(arrDelay) >= 5 ? arrPlanned : undefined,
      note: delayText(arrDelay),
      tone: delayTone(arrDelay),
      active: true,
    });
  } else if (f.arr.estimated != null) {
    rows.push({
      key: 'arr-est',
      label: '预计到达',
      time: formatClock(f.arr.estimated, f.arr.timezone),
      planned: Math.abs(arrDelay) >= 5 ? arrPlanned : undefined,
      note: delayText(arrDelay),
      tone: delayTone(arrDelay),
      active: airborne,
    });
  } else {
    rows.push({ key: 'arr-plan', label: '计划到达', time: arrPlanned });
  }

  const arrInfo = [
    f.arr.terminal ? `航站楼 ${f.arr.terminal}` : null,
    f.arr.gate ? `登机口 ${f.arr.gate}` : null,
    f.arr.baggage ? `行李转盘 ${f.arr.baggage}` : null,
  ].filter(Boolean);
  if (arrInfo.length > 0) {
    rows.push({ key: 'arr-info', label: '到达信息', note: arrInfo.join(' · ') });
  }
  return rows;
}
