import type { Flight, FlightEnd, WeatherNow } from '../types';
import type { Tone } from '../theme';
import { arrDelayMin, depDelayMin, effectiveStatus } from './flightModel';
import { formatClock } from './time';

export interface DelayPrediction {
  /** 预测对象：起飞 / 到达 */
  kind: 'departure' | 'arrival';
  tone: Tone;
  headline: string;
  /** 预计时间戳 */
  expectedMs: number | null;
  /** 相对计划的预计偏差（分钟，正数为延误） */
  expectedDelayMin: number;
  reasons: string[];
  confidence: '较高' | '中等' | '参考';
}

function localHour(end: FlightEnd, fallbackMs: number | null): number | null {
  const t = end.scheduled ?? fallbackMs;
  if (t == null) return null;
  const clock = formatClock(t, end.timezone);
  const m = /^(\d{1,2}):/.exec(clock);
  return m ? Number(m[1]) : null;
}

function weatherPenalty(w: WeatherNow | null | undefined, where: string): { extra: number; reason?: string } {
  if (!w) return { extra: 0 };
  const c = w.code;
  if (c >= 95) return { extra: 25, reason: `${where}有雷暴` };
  if (c >= 71 && c <= 77) return { extra: 20, reason: `${where}有降雪` };
  if (c === 45 || c === 48) return { extra: 15, reason: `${where}有雾` };
  if (c >= 51 && c <= 67) return { extra: 8, reason: `${where}有降水` };
  if (w.windKmh >= 45) return { extra: 10, reason: `${where}风力较大` };
  return { extra: 0 };
}

/**
 * 基于航班当前状态、出发地天气与出港时段的规则化延误预测。
 * 并非航司官方数据，仅供参考。
 */
export function predictDelay(
  f: Flight,
  now: number,
  depWeather?: WeatherNow | null,
): DelayPrediction | null {
  const status = effectiveStatus(f, now);
  if (status === 'cancelled' || status === 'diverted' || status === 'incident' || status === 'landed') {
    return null;
  }
  const departed = f.dep.actual != null || status === 'active';

  if (departed) {
    // 已起飞：预测到达
    const base = arrDelayMin(f);
    const level = base >= 45 ? 'bad' : base >= 15 ? 'warn' : 'ok';
    const tone: Tone = level;
    return {
      kind: 'arrival',
      tone,
      headline:
        base >= 15 ? `预计晚到 ${base} 分钟` : base <= -5 ? `预计早到 ${-base} 分钟` : '预计准点到达',
      expectedMs: f.arr.scheduled != null ? f.arr.scheduled + base * 60000 : null,
      expectedDelayMin: base,
      reasons: base >= 15 ? ['航班已出现延误'] : ['目前进度正常'],
      confidence: '较高',
    };
  }

  // 未起飞：预测起飞
  const base = depDelayMin(f);
  const reasons: string[] = [];
  let extra = 0;

  const wx = weatherPenalty(depWeather, '出发地');
  extra += wx.extra;
  if (wx.reason) reasons.push(wx.reason);

  const hour = localHour(f.dep, now);
  if (hour != null && hour >= 17 && hour <= 22) {
    extra += 8;
    reasons.push('傍晚出港高峰，放行压力较大');
  } else if (hour != null && hour >= 5 && hour <= 8) {
    reasons.push('早班机历史准点率较高');
  }

  if (base >= 15) reasons.push(`当前已延误 ${base} 分钟`);
  else if (base === 0 && reasons.length === 0) reasons.push('当前状态正常');

  const expectedDelayMin = Math.max(0, base + extra);
  const tone: Tone = expectedDelayMin >= 45 ? 'bad' : expectedDelayMin >= 15 ? 'warn' : 'ok';
  const headline =
    expectedDelayMin >= 15 ? `预计延误约 ${expectedDelayMin} 分钟` : '准点起飞可能性高';

  return {
    kind: 'departure',
    tone,
    headline,
    expectedMs: f.dep.scheduled != null ? f.dep.scheduled + expectedDelayMin * 60000 : null,
    expectedDelayMin,
    reasons: reasons.length ? reasons : ['暂无异常信号'],
    confidence: base >= 15 || wx.extra >= 15 ? '中等' : '参考',
  };
}
