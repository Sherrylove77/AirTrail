import { haversineKm } from './geo';
import type { CoordLookup } from './railMap';
import { stationCoord } from './stations';
import {
  trainArrMs,
  trainDepMs,
  trainDurationMin,
  trainStatus,
  type TrainTrip,
} from './trainTrips';

/**
 * 铁路专页统计层（参考 RailDek 的功能形态：出发牌 / 网络地图 /
 * 里程碑 / 车站页 / 列车收藏 / 年度回顾，只借鉴形态与设计语言）。
 * 全部纯函数，坐标查询可注入便于单测；里程为起讫站直线距估算，
 * UI 必须注明「估算」，不冒充实际铁路里程。
 */

/** 常用车型（表单点选，可手输其他）；不含任何官方素材 */
export const COMMON_TRAIN_MODELS = [
  'CR400AF',
  'CR400BF',
  'CR300AF',
  'CR300BF',
  'CRH380A',
  'CRH380B',
  'CRH380D',
  'CRH2A',
  'CRH3C',
  'CRH5A',
  'CRH6A',
  'CR200J',
] as const;

export type TrainCategory = 'fuxing' | 'hexie' | 'intercity' | 'conventional' | 'unknown';

export const TRAIN_CATEGORY_LABEL: Record<TrainCategory, string> = {
  fuxing: '复兴号',
  hexie: '和谐号',
  intercity: '城际动车',
  conventional: '普速列车',
  unknown: '车型未记',
};

/** 类别配色（原创着色，用于列车侧面示意与收藏徽章） */
export const TRAIN_CATEGORY_COLOR: Record<TrainCategory, string> = {
  fuxing: '#B4653F',
  hexie: '#4E7D74',
  intercity: '#7FA8A0',
  conventional: '#2E5E4E',
  unknown: '#9C752F',
};

/** 按车型优先、车次前缀兜底归类 */
export function trainCategory(trip: Pick<TrainTrip, 'trainNo' | 'trainModel'>): TrainCategory {
  const model = (trip.trainModel ?? '').toUpperCase().replace(/[\s-]/g, '');
  if (/^CR(400|300|200)/.test(model)) return 'fuxing';
  if (/^CRH6/.test(model)) return 'intercity';
  if (/^CRH/.test(model)) return 'hexie';
  if (model) return 'unknown';
  const prefix = trip.trainNo.toUpperCase().replace(/[^A-Z]/g, '');
  if (prefix === 'C' || prefix === 'S') return 'intercity';
  if (['K', 'T', 'Z', 'Y', 'L'].includes(prefix)) return 'conventional';
  return 'unknown';
}

/** 车次前缀字母（G/D/C/K…），收藏聚合用 */
export function trainPrefix(trainNo: string): string {
  const match = /^[A-Za-z]+/.exec(trainNo.trim());
  return match ? match[0].toUpperCase() : '其他';
}

/** 单段估算里程 km（起讫站直线距）；任一站无坐标返回 null */
export function estimateTripKm(
  trip: Pick<TrainTrip, 'fromStation' | 'toStation'>,
  lookup: CoordLookup = stationCoord,
): number | null {
  const from = lookup(trip.fromStation);
  const to = lookup(trip.toStation);
  if (!from || !to || from.name === to.name) return null;
  return haversineKm(from, to);
}

export interface RailRouteStat {
  route: string;
  from: string;
  to: string;
  count: number;
  /** 该路线估算里程合计（无坐标为 null） */
  km: number | null;
}

export interface RailStationStat {
  name: string;
  visits: number;
  firstDate: string;
  lastDate: string;
  /** 相关已完成行程 id（出发时间升序） */
  tripIds: string[];
}

export interface RailYearStat {
  year: number;
  count: number;
  km: number;
  minutes: number;
  stations: number;
  longest: { route: string; km: number | null; minutes: number | null } | null;
}

export interface RailMilestone {
  id: string;
  label: string;
  detail: string;
  achieved: boolean;
  /** 0-1，未达成时展示进度 */
  progress: number;
}

export interface RailCollectionItem {
  key: string;
  label: string;
  category: TrainCategory;
  count: number;
  km: number;
  minutes: number;
  firstDate: string;
  lastDate: string;
  /** 最近一次乘坐路线 */
  lastRoute: string;
  /** 车型投运年份（内置小表，未知为 null） */
  introYear: number | null;
}

export interface RailOverview {
  completedCount: number;
  upcomingCount: number;
  /** 已完成估算总里程 km（直线距） */
  totalKm: number;
  /** 有坐标可估算的已完成段数 */
  kmCoveredCount: number;
  totalMinutes: number;
  stationCount: number;
  /** 下一班（待出发最早 / 行驶中），无则 null */
  nextTrip: TrainTrip | null;
  routes: RailRouteStat[];
  stations: RailStationStat[];
  years: RailYearStat[];
  milestones: RailMilestone[];
  collection: RailCollectionItem[];
  longestKm: { route: string; km: number; tripId: string } | null;
}

function completedTrips(trips: TrainTrip[], now: number): TrainTrip[] {
  return trips
    .filter((t) => trainStatus(t, now) === 'arrived')
    .sort((a, b) => trainDepMs(a) - trainDepMs(b));
}

/** 下一班：行驶中优先，其次出发时间最近的待出发 */
export function nextTrainTrip(trips: TrainTrip[], now: number): TrainTrip | null {
  const running = trips
    .filter((t) => trainStatus(t, now) === 'running')
    .sort((a, b) => trainArrMs(a) - trainArrMs(b));
  if (running.length) return running[0];
  const upcoming = trips
    .filter((t) => trainStatus(t, now) === 'upcoming')
    .sort((a, b) => trainDepMs(a) - trainDepMs(b));
  return upcoming[0] ?? null;
}

export function computeRailOverview(
  trips: TrainTrip[],
  now: number,
  lookup: CoordLookup = stationCoord,
): RailOverview {
  const done = completedTrips(trips, now);
  const upcomingCount = trips.filter((t) => {
    const s = trainStatus(t, now);
    return s === 'upcoming' || s === 'running';
  }).length;

  let totalKm = 0;
  let kmCoveredCount = 0;
  let totalMinutes = 0;
  let longestKm: RailOverview['longestKm'] = null;
  const routeMap = new Map<string, RailRouteStat>();
  const stationMap = new Map<string, RailStationStat>();
  const yearMap = new Map<number, RailYearStat & { stationSet: Set<string> }>();
  const collectionMap = new Map<string, RailCollectionItem>();

  for (const trip of done) {
    const km = estimateTripKm(trip, lookup);
    const minutes = trainDurationMin(trip) ?? 0;
    totalMinutes += minutes;
    if (km != null) {
      totalKm += km;
      kmCoveredCount += 1;
      const route = `${trip.fromStation} → ${trip.toStation}`;
      if (!longestKm || km > longestKm.km) longestKm = { route, km, tripId: trip.id };
    }

    const routeKey = [trip.fromStation, trip.toStation].sort().join('|');
    const routeEntry =
      routeMap.get(routeKey) ??
      ({
        route: `${trip.fromStation} ⇄ ${trip.toStation}`,
        from: trip.fromStation,
        to: trip.toStation,
        count: 0,
        km: null,
      } satisfies RailRouteStat);
    routeEntry.count += 1;
    if (km != null) routeEntry.km = (routeEntry.km ?? 0) + km;
    routeMap.set(routeKey, routeEntry);

    for (const name of [trip.fromStation, trip.toStation]) {
      const entry =
        stationMap.get(name) ??
        ({ name, visits: 0, firstDate: trip.depDate, lastDate: trip.depDate, tripIds: [] } satisfies RailStationStat);
      entry.visits += 1;
      if (trip.depDate < entry.firstDate) entry.firstDate = trip.depDate;
      if (trip.depDate > entry.lastDate) entry.lastDate = trip.depDate;
      if (!entry.tripIds.includes(trip.id)) entry.tripIds.push(trip.id);
      stationMap.set(name, entry);
    }

    const year = Number(trip.depDate.slice(0, 4));
    const yearEntry =
      yearMap.get(year) ??
      ({
        year,
        count: 0,
        km: 0,
        minutes: 0,
        stations: 0,
        longest: null,
        stationSet: new Set<string>(),
      } satisfies RailYearStat & { stationSet: Set<string> });
    yearEntry.count += 1;
    yearEntry.minutes += minutes;
    if (km != null) yearEntry.km += km;
    yearEntry.stationSet.add(trip.fromStation);
    yearEntry.stationSet.add(trip.toStation);
    const routeLabel = `${trip.fromStation} → ${trip.toStation}`;
    if (
      !yearEntry.longest ||
      (km ?? 0) > (yearEntry.longest.km ?? 0) ||
      (km == null && minutes > (yearEntry.longest.minutes ?? 0))
    ) {
      yearEntry.longest = { route: routeLabel, km, minutes: minutes || null };
    }
    yearMap.set(year, yearEntry);

    const category = trainCategory(trip);
    const model = trip.trainModel?.trim().toUpperCase();
    const key = model || `prefix:${trainPrefix(trip.trainNo)}`;
    const label = model || `${trainPrefix(trip.trainNo)} 字头列车`;
    const item =
      collectionMap.get(key) ??
      ({
        key,
        label,
        category,
        count: 0,
        km: 0,
        minutes: 0,
        firstDate: trip.depDate,
        lastDate: trip.depDate,
        lastRoute: `${trip.fromStation} → ${trip.toStation}`,
        introYear: trainModelIntroYear(model),
      } satisfies RailCollectionItem);
    item.count += 1;
    item.minutes += minutes;
    if (km != null) item.km += km;
    if (trip.depDate < item.firstDate) item.firstDate = trip.depDate;
    if (trip.depDate >= item.lastDate) {
      item.lastDate = trip.depDate;
      item.lastRoute = `${trip.fromStation} → ${trip.toStation}`;
    }
    collectionMap.set(key, item);
  }

  const stations = [...stationMap.values()].sort(
    (a, b) => b.visits - a.visits || a.name.localeCompare(b.name, 'zh-CN'),
  );
  const years = [...yearMap.values()]
    .map(({ stationSet, ...rest }) => ({ ...rest, stations: stationSet.size }))
    .sort((a, b) => b.year - a.year);
  const routes = [...routeMap.values()].sort(
    (a, b) => b.count - a.count || (b.km ?? 0) - (a.km ?? 0),
  );
  const collection = [...collectionMap.values()].sort(
    (a, b) => b.count - a.count || b.km - a.km,
  );

  const milestones = buildMilestones({
    completedCount: done.length,
    totalKm,
    stationCount: stations.length,
    routeCount: routes.length,
    modelCount: collection.filter((c) => !c.key.startsWith('prefix:')).length,
    longestKm: longestKm?.km ?? 0,
  });

  return {
    completedCount: done.length,
    upcomingCount,
    totalKm,
    kmCoveredCount,
    totalMinutes,
    stationCount: stations.length,
    nextTrip: nextTrainTrip(trips, now),
    routes,
    stations,
    years,
    milestones,
    collection,
    longestKm,
  };
}

function buildMilestones(input: {
  completedCount: number;
  totalKm: number;
  stationCount: number;
  routeCount: number;
  modelCount: number;
  longestKm: number;
}): RailMilestone[] {
  const defs: { id: string; label: string; target: number; value: number; unit: string }[] = [
    { id: 'first', label: '首乘出发', target: 1, value: input.completedCount, unit: '段' },
    { id: 'trips10', label: '十段之旅', target: 10, value: input.completedCount, unit: '段' },
    { id: 'km1000', label: '千里铁道', target: 1000, value: Math.round(input.totalKm), unit: 'km' },
    { id: 'km5000', label: '五千公里', target: 5000, value: Math.round(input.totalKm), unit: 'km' },
    { id: 'km10000', label: '万里行', target: 10000, value: Math.round(input.totalKm), unit: 'km' },
    { id: 'stations10', label: '十站巡礼', target: 10, value: input.stationCount, unit: '站' },
    { id: 'stations25', label: '廿五站', target: 25, value: input.stationCount, unit: '站' },
    { id: 'routes5', label: '五线纵横', target: 5, value: input.routeCount, unit: '条路线' },
    { id: 'models3', label: '车型收藏家', target: 3, value: input.modelCount, unit: '种车型' },
    { id: 'long800', label: '长途一跃', target: 800, value: Math.round(input.longestKm), unit: 'km' },
  ];
  return defs.map((d) => ({
    id: d.id,
    label: d.label,
    detail: `${Math.min(d.value, d.target).toLocaleString('en-US')} / ${d.target.toLocaleString('en-US')} ${d.unit}`,
    achieved: d.value >= d.target,
    progress: Math.min(1, d.target > 0 ? d.value / d.target : 0),
  }));
}

/** 按年过滤行程（年度回放地图用）；'all' 不过滤 */
export function tripsInYear(trips: TrainTrip[], year: number | 'all'): TrainTrip[] {
  if (year === 'all') return trips;
  return trips.filter((t) => t.depDate.startsWith(String(year)));
}

export function railYears(trips: TrainTrip[]): number[] {
  const set = new Set<number>();
  for (const t of trips) {
    if (!t.cancelled) set.add(Number(t.depDate.slice(0, 4)));
  }
  return [...set].sort((a, b) => b - a);
}

/** 常见车型投运年份（公开常识小表，车型统计「最新/经典」用；未知返回 null） */
const TRAIN_MODEL_INTRO_YEAR: Record<string, number> = {
  CR400AF: 2017,
  CR400BF: 2017,
  CR300AF: 2019,
  CR300BF: 2019,
  CR200J: 2019,
  CRH380A: 2010,
  CRH380B: 2011,
  CRH380C: 2011,
  CRH380D: 2012,
  CRH1A: 2007,
  CRH2A: 2007,
  CRH3C: 2008,
  CRH5A: 2007,
  CRH6A: 2013,
  CRH6F: 2014,
};

export function trainModelIntroYear(model?: string | null): number | null {
  if (!model) return null;
  const key = model.toUpperCase().replace(/[\s-]/g, '');
  return TRAIN_MODEL_INTRO_YEAR[key] ?? null;
}

export interface TrainProgress {
  /** 0-1，按出发/到达时刻线性估算（无实时位置） */
  ratio: number;
  percent: number;
  remainMinutes: number;
  /** 估算剩余里程（直线距 × 剩余比例），无坐标为 null */
  remainKm: number | null;
  totalKm: number | null;
}

/** 行驶进度估算：只按时刻线性推算，UI 必须注明估算，不冒充实时位置 */
export function trainProgress(
  trip: TrainTrip,
  now: number,
  lookup: CoordLookup = stationCoord,
): TrainProgress | null {
  const dep = trainDepMs(trip);
  const arr = trainArrMs(trip);
  if (arr <= dep) return null;
  const ratio = Math.min(1, Math.max(0, (now - dep) / (arr - dep)));
  const totalKm = estimateTripKm(trip, lookup);
  return {
    ratio,
    percent: Math.round(ratio * 100),
    remainMinutes: Math.max(0, Math.round((arr - now) / 60000)),
    remainKm: totalKm != null ? totalKm * (1 - ratio) : null,
    totalKm,
  };
}
