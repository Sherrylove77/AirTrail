import type { Trip } from '../types';
import { endClock, sourceText, statusInfo, tripHint } from './flightModel';
import { formatDateLabel, formatDuration } from './time';

/**
 * 生成可分享的行程文本。用于系统分享面板与复制到剪贴板。
 * 只包含航班公开信息，不含账号等隐私数据。
 */
export function buildShareText(trip: Trip, now: number = Date.now()): string {
  const f = trip.flight;
  if (!f) {
    return `我在「云迹 AirTrail」关注了航班 ${trip.flightIata}（${trip.date}），一起看它的动态吧。`;
  }
  const status = statusInfo(f, now);
  const depCity = f.dep.city ?? f.dep.iata;
  const arrCity = f.arr.city ?? f.arr.iata;
  const lines = [
    `✈️ 云迹 AirTrail · 我的航班`,
    `${f.flightIata}  ${depCity}(${f.dep.iata}) → ${arrCity}(${f.arr.iata})`,
    `${formatDateLabel(f.date)} · ${endClock(f.dep, 'best')} 起飞 / ${endClock(f.arr, 'best')} 到达${
      f.durationMin ? ` · 约 ${formatDuration(f.durationMin)}` : ''
    }`,
    `状态：${status.text} · ${tripHint(f, now)}`,
  ];
  const place = [
    f.dep.terminal ? `航站楼 ${f.dep.terminal}` : null,
    f.dep.gate ? `登机口 ${f.dep.gate}` : null,
    f.arr.baggage ? `行李转盘 ${f.arr.baggage}` : null,
  ].filter(Boolean);
  if (place.length) lines.push(place.join(' · '));
  if (f.aircraft?.registration) {
    lines.push(`机型 ${f.aircraft.modelText ?? f.aircraft.typeCode ?? '—'} · 注册号 ${f.aircraft.registration}`);
  }
  lines.push(`（${sourceText(f)}）`);
  return lines.join('\n');
}
