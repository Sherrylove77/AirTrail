import type { Trip } from '../types';
import { aircraftModelName } from './aircraft';
import { arrTimeMs, effectiveStatus } from './flightModel';
import { flightKm } from './stats';

/**
 * 机型收藏与运行信息估算（参考飞行日志的机型页形态，只借鉴功能形态）。
 * 全部纯函数：家族归类供原创 SVG 示意参数化，座位数为该机型典型布局
 * 区间（非本机实际座位），碳排为粗略估算，UI 必须注明估算口径。
 */

export type AircraftFamily =
  | 'b737'
  | 'a320'
  | 'a321'
  | 'a330'
  | 'a350'
  | 'b777'
  | 'b787'
  | 'b747'
  | 'a380'
  | 'c919'
  | 'arj21'
  | 'regional'
  | 'prop'
  | 'unknown';

export interface AircraftFamilySpec {
  family: AircraftFamily;
  label: string;
  manufacturer: string;
  /** 机身相对长度 0.72-1，供示意参数化 */
  lengthScale: number;
  engines: 2 | 4;
  /** 翼梢小翼/鲨鳍 */
  winglet: boolean;
  /** 双层客舱（A380 全长 / 747 前部驼峰） */
  deck: 'none' | 'hump' | 'full';
  /** 螺旋桨支线 */
  prop: boolean;
  /** 典型座位数区间 [min, max]，未知为 null */
  seats: [number, number] | null;
  /** 宽体/窄体/支线，碳排与文案用 */
  body: 'wide' | 'narrow' | 'regional' | 'unknown';
}

const SPECS: Record<AircraftFamily, AircraftFamilySpec> = {
  b737: { family: 'b737', label: '波音 737 家族', manufacturer: '波音', lengthScale: 0.86, engines: 2, winglet: true, deck: 'none', prop: false, seats: [138, 204], body: 'narrow' },
  a320: { family: 'a320', label: '空客 A320 家族', manufacturer: '空客', lengthScale: 0.84, engines: 2, winglet: true, deck: 'none', prop: false, seats: [150, 194], body: 'narrow' },
  a321: { family: 'a321', label: '空客 A321', manufacturer: '空客', lengthScale: 0.92, engines: 2, winglet: true, deck: 'none', prop: false, seats: [185, 244], body: 'narrow' },
  a330: { family: 'a330', label: '空客 A330', manufacturer: '空客', lengthScale: 0.97, engines: 2, winglet: true, deck: 'none', prop: false, seats: [247, 335], body: 'wide' },
  a350: { family: 'a350', label: '空客 A350', manufacturer: '空客', lengthScale: 1, engines: 2, winglet: true, deck: 'none', prop: false, seats: [300, 410], body: 'wide' },
  b777: { family: 'b777', label: '波音 777', manufacturer: '波音', lengthScale: 1, engines: 2, winglet: false, deck: 'none', prop: false, seats: [314, 396], body: 'wide' },
  b787: { family: 'b787', label: '波音 787 梦想客机', manufacturer: '波音', lengthScale: 0.94, engines: 2, winglet: false, deck: 'none', prop: false, seats: [242, 330], body: 'wide' },
  b747: { family: 'b747', label: '波音 747', manufacturer: '波音', lengthScale: 1, engines: 4, winglet: true, deck: 'hump', prop: false, seats: [366, 467], body: 'wide' },
  a380: { family: 'a380', label: '空客 A380', manufacturer: '空客', lengthScale: 0.98, engines: 4, winglet: false, deck: 'full', prop: false, seats: [489, 615], body: 'wide' },
  c919: { family: 'c919', label: '商飞 C919', manufacturer: '中国商飞', lengthScale: 0.85, engines: 2, winglet: true, deck: 'none', prop: false, seats: [158, 192], body: 'narrow' },
  arj21: { family: 'arj21', label: '商飞 ARJ21', manufacturer: '中国商飞', lengthScale: 0.74, engines: 2, winglet: false, deck: 'none', prop: false, seats: [78, 105], body: 'regional' },
  regional: { family: 'regional', label: '支线喷气', manufacturer: '其他制造商', lengthScale: 0.76, engines: 2, winglet: true, deck: 'none', prop: false, seats: [70, 130], body: 'regional' },
  prop: { family: 'prop', label: '涡桨支线', manufacturer: '其他制造商', lengthScale: 0.72, engines: 2, winglet: false, deck: 'none', prop: true, seats: [48, 78], body: 'regional' },
  unknown: { family: 'unknown', label: '机型待补全', manufacturer: '未知', lengthScale: 0.86, engines: 2, winglet: true, deck: 'none', prop: false, seats: null, body: 'unknown' },
};

/** 按机型代码 / 名称文本归类家族；无法识别返回 unknown */
export function aircraftFamily(
  typeCode?: string | null,
  modelText?: string | null,
): AircraftFamily {
  const code = (typeCode ?? '').trim().toUpperCase();
  const text = `${code} ${(modelText ?? '').toUpperCase()}`;
  if (/C919/.test(text)) return 'c919';
  if (/ARJ21|ARJ2/.test(text)) return 'arj21';
  if (/MA60|MA600|AT[47]|DH8|DASH/.test(text)) return 'prop';
  if (/A38|A380/.test(text)) return 'a380';
  if (/B74|747/.test(text)) return 'b747';
  if (/A35|A350/.test(text)) return 'a350';
  if (/A33|A330/.test(text)) return 'a330';
  if (/B77|777/.test(text)) return 'b777';
  if (/B78|787/.test(text)) return 'b787';
  if (/A321|A21N|32Q/.test(text)) return 'a321';
  if (/A31|A32|BCS|A220/.test(text)) return 'a320';
  if (/B73|737|7M[789X]/.test(text)) return 'b737';
  if (/E1[79]|E29|CRJ|E-JET|EMBRAER/.test(text)) return 'regional';
  return 'unknown';
}

export function aircraftFamilySpec(
  typeCode?: string | null,
  modelText?: string | null,
): AircraftFamilySpec {
  return SPECS[aircraftFamily(typeCode, modelText)];
}

export function aircraftSpecByFamily(family: AircraftFamily): AircraftFamilySpec {
  return SPECS[family];
}

/** 机型全称（中文优先）：波音 737-800 / 空客 A321neo / 商飞 C919 */
export function aircraftFullName(
  typeCode?: string | null,
  modelText?: string | null,
): string | null {
  const raw = modelText?.trim() || aircraftModelName(typeCode);
  if (!raw) return null;
  return raw
    .replace(/^Boeing\s+/i, '波音 ')
    .replace(/^Airbus\s+/i, '空客 ')
    .replace(/^COMAC\s+/i, '商飞 ')
    .replace(/^Embraer\s+/i, '巴航 ');
}

export interface CarbonEstimate {
  /** 个人碳排 kg（估算） */
  perPassengerKg: number;
  /** 全机总碳排 t（按典型座位数中值估算），座位未知为 null */
  totalTonnes: number | null;
  /** 估算因子 kg/km/人 */
  factorKgPerKm: number;
}

/**
 * 碳排粗略估算：按航段距离分档的人均因子（短途起降占比高、因子大），
 * 参考行业平均量级（含高空效应粗略折算），非航司官方数据。
 */
export function estimateCarbon(
  km: number | null,
  spec: AircraftFamilySpec,
): CarbonEstimate | null {
  if (km == null || km <= 0) return null;
  const factor = km < 1500 ? 0.18 : km < 4000 ? 0.13 : 0.11;
  const perPassengerKg = km * factor;
  const seatsMid = spec.seats ? Math.round((spec.seats[0] + spec.seats[1]) / 2) : null;
  return {
    perPassengerKg,
    totalTonnes: seatsMid ? (perPassengerKg * seatsMid) / 1000 : null,
    factorKgPerKm: factor,
  };
}

export interface AircraftCollectionItem {
  /** 机型全称（聚合键） */
  name: string;
  code: string;
  family: AircraftFamily;
  manufacturer: string;
  count: number;
  /** 占已知机型段数比例 0-1 */
  share: number;
  /** 首次乘坐（解锁）日期与航线 */
  firstDate: string;
  firstRoute: string;
  firstFlightIata: string;
  lastDate: string;
}

export interface AircraftCollection {
  /** 机型种数 */
  typeCount: number;
  knownCount: number;
  unknownCount: number;
  /** 制造商 → 机型种数（参考图徽章计数口径） */
  manufacturers: { name: string; types: number; count: number }[];
  /** 常见机型（段数降序） */
  items: AircraftCollectionItem[];
  /** 最近解锁（首次乘坐日期降序） */
  recentUnlocks: AircraftCollectionItem[];
  /** 特殊机型：最近解锁的那一种 */
  special: AircraftCollectionItem | null;
  years: number[];
}

/**
 * 机型收藏聚合：只统计已完成航班（解锁语义），可按年份筛选。
 * 机型未知段数单独计数，不进收藏。
 */
export function computeAircraftCollection(
  trips: Trip[],
  now: number,
  year: number | 'all' = 'all',
): AircraftCollection {
  const done = trips
    .filter((t) => t.flight && effectiveStatus(t.flight, now) === 'landed')
    .filter((t) => year === 'all' || t.date.startsWith(String(year)))
    .sort((a, b) => (arrTimeMs(a.flight!) ?? 0) - (arrTimeMs(b.flight!) ?? 0));

  const map = new Map<string, AircraftCollectionItem>();
  let unknownCount = 0;
  const yearSet = new Set<number>();
  for (const trip of trips) {
    if (trip.flight && effectiveStatus(trip.flight, now) === 'landed') {
      yearSet.add(Number(trip.date.slice(0, 4)));
    }
  }

  for (const trip of done) {
    const f = trip.flight!;
    const typeCode = f.aircraft?.typeCode?.trim().toUpperCase();
    const name = aircraftFullName(typeCode, f.aircraft?.modelText);
    if (!typeCode || !name) {
      unknownCount += 1;
      continue;
    }
    const spec = aircraftFamilySpec(typeCode, f.aircraft?.modelText);
    const existing = map.get(name);
    if (existing) {
      existing.count += 1;
      if (trip.date > existing.lastDate) existing.lastDate = trip.date;
    } else {
      map.set(name, {
        name,
        code: typeCode,
        family: spec.family,
        manufacturer: spec.manufacturer,
        count: 1,
        share: 0,
        firstDate: trip.date,
        firstRoute: `${f.dep.iata} → ${f.arr.iata}`,
        firstFlightIata: f.flightIata,
        lastDate: trip.date,
      });
    }
  }

  const items = [...map.values()];
  const knownCount = items.reduce((sum, i) => sum + i.count, 0);
  for (const item of items) item.share = knownCount > 0 ? item.count / knownCount : 0;
  items.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const manuMap = new Map<string, { name: string; types: number; count: number }>();
  for (const item of items) {
    const entry = manuMap.get(item.manufacturer) ?? {
      name: item.manufacturer,
      types: 0,
      count: 0,
    };
    entry.types += 1;
    entry.count += item.count;
    manuMap.set(item.manufacturer, entry);
  }

  const recentUnlocks = [...items].sort(
    (a, b) => b.firstDate.localeCompare(a.firstDate) || b.count - a.count,
  );

  return {
    typeCount: items.length,
    knownCount,
    unknownCount,
    manufacturers: [...manuMap.values()].sort((a, b) => b.types - a.types || b.count - a.count),
    items,
    recentUnlocks,
    special: recentUnlocks[0] ?? null,
    years: [...yearSet].sort((a, b) => b - a),
  };
}

/** 单段里程（复用 stats.flightKm，详情碳排用） */
export { flightKm };
