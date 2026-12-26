import { stationCoord, type StationCoord } from './stations';
import { trainStatus, type TrainTrip } from './trainTrips';

/**
 * 铁路足迹地图数据构建：已完成段画实线、待出发/行驶中画虚线，
 * 重复路线聚合计数（地图加粗 + ×N），坐标未覆盖的站优雅跳过并计数。
 * 坐标查询可注入，便于单测；默认用内置离线坐标表。
 */

export interface RailMapRoute {
  from: StationCoord;
  to: StationCoord;
  /** 同一方向（往返合并）已完成次数 */
  count: number;
  /** true = 待出发/行驶中（虚线） */
  upcoming: boolean;
}

export interface RailMapStation extends StationCoord {
  /** 到访次数（已完成段的起讫各计 1） */
  visits: number;
}

export interface RailMapData {
  routes: RailMapRoute[];
  stations: RailMapStation[];
  /** 有记录但坐标未覆盖、未在地图显示的站名（去重） */
  unlocated: string[];
}

export type CoordLookup = (name: string) => StationCoord | null;

export function buildRailMapData(
  trips: TrainTrip[],
  now: number,
  lookup: CoordLookup = stationCoord,
): RailMapData {
  const routeMap = new Map<string, RailMapRoute>();
  const stationMap = new Map<string, RailMapStation>();
  const unlocated = new Set<string>();

  const noteStation = (coord: StationCoord, countVisit: boolean) => {
    const entry = stationMap.get(coord.name) ?? { ...coord, visits: 0 };
    if (countVisit) entry.visits += 1;
    stationMap.set(coord.name, entry);
  };

  for (const trip of trips) {
    const status = trainStatus(trip, now);
    if (status === 'cancelled') continue;
    const upcoming = status !== 'arrived';
    const from = lookup(trip.fromStation);
    const to = lookup(trip.toStation);
    if (!from) unlocated.add(trip.fromStation.trim());
    if (!to) unlocated.add(trip.toStation.trim());
    // 站点圆点：任一端能定位就显示；到访次数只计已完成
    if (from) noteStation(from, !upcoming);
    if (to) noteStation(to, !upcoming);
    if (!from || !to || from.name === to.name) continue;
    // 往返合并为一条线，方向取首次出现
    const key = [from.name, to.name].sort().join('|') + (upcoming ? '|up' : '|done');
    const entry = routeMap.get(key) ?? { from, to, count: 0, upcoming };
    entry.count += 1;
    routeMap.set(key, entry);
  }

  return {
    routes: [...routeMap.values()].sort(
      (a, b) => Number(a.upcoming) - Number(b.upcoming) || b.count - a.count,
    ),
    stations: [...stationMap.values()].sort((a, b) => b.visits - a.visits),
    unlocated: [...unlocated].sort((a, b) => a.localeCompare(b, 'zh-CN')),
  };
}
