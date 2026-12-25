import type { MapFlight } from '../components/mapHtml';
import type { Flight, TracePoint } from '../types';
import { flightProgress } from './flightModel';

/** 把航班快照转换为地图组件需要的数据；缺少机场坐标时返回 null */
export function toMapFlight(
  id: string,
  f: Flight,
  now: number,
  trace?: TracePoint[] | null,
): MapFlight | null {
  if (f.dep.lat == null || f.dep.lng == null || f.arr.lat == null || f.arr.lng == null) return null;
  return {
    id,
    flightIata: f.flightIata,
    dep: { iata: f.dep.iata, lat: f.dep.lat, lng: f.dep.lng },
    arr: { iata: f.arr.iata, lat: f.arr.lat, lng: f.arr.lng },
    live: f.live ? { lat: f.live.lat, lng: f.live.lng, heading: f.live.heading } : null,
    progress: flightProgress(f, now),
    trace: trace && trace.length > 1 ? trace.map((p) => ({ lat: p.lat, lng: p.lng })) : null,
  };
}
