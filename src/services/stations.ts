import STATIONS from '../data/stations.json';
import STATION_COORDS from '../data/stationCoords.json';

/**
 * 全国客运站数据集（内置，离线查询）。
 * 来源：12306 公开静态车站表 station_name.js
 * （https://kyfw.12306.cn/otn/resources/js/framework/station_name.js），
 * 2026-12-26 构建时一次性抓取转紧凑格式，运行时不联网、不爬 12306。
 * 共 3423 站，src/data/stations.json 约 154KB。
 * 每行：[站名, 拼音全拼, 拼音首字母, 电报码, 城市]
 */
type StationRow = [string, string, string, string, string];

const DB = STATIONS as unknown as StationRow[];

export interface Station {
  name: string;
  pinyin: string;
  initials: string;
  telecode: string;
  city: string;
}

export const STATION_COUNT = DB.length;

function toStation(row: StationRow): Station {
  return { name: row[0], pinyin: row[1], initials: row[2], telecode: row[3], city: row[4] };
}

/**
 * 车站搜索：站名精确/前缀 > 首字母精确 > 拼音前缀 > 首字母前缀 >
 * 城市精确/前缀 > 站名包含 > 拼音包含 > 城市包含；
 * 历史常用站加权靠前。空查询返回常用站（无历史时为空，保留手动输入兜底）。
 */
export function searchStations(
  query: string,
  options: { limit?: number; frequentNames?: string[] } = {},
): Station[] {
  const limit = options.limit ?? 8;
  const frequent = options.frequentNames ?? [];
  const q = query.trim();
  if (!q) {
    const byName = new Map(DB.map((row) => [row[0], row]));
    return frequent
      .map((name) => byName.get(name))
      .filter((row): row is StationRow => Boolean(row))
      .slice(0, limit)
      .map(toStation);
  }
  const lower = q.toLowerCase();
  const frequentSet = new Set(frequent);
  const scored: { row: StationRow; score: number }[] = [];
  for (const row of DB) {
    const [name, pinyin, initials, , city] = row;
    let score = -1;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 88;
    else if (initials === lower) score = 84;
    else if (pinyin.startsWith(lower)) score = 78;
    else if (initials.startsWith(lower)) score = 72;
    else if (city === q) score = 68;
    else if (city.startsWith(q)) score = 62;
    else if (name.includes(q)) score = 55;
    else if (pinyin.includes(lower)) score = 45;
    else if (city.includes(q)) score = 40;
    if (score < 0) continue;
    if (frequentSet.has(name) && score < 100) score += 12;
    scored.push({ row, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.row[0].length - b.row[0].length ||
      a.row[0].localeCompare(b.row[0], 'zh-CN'),
  );
  return scored.slice(0, limit).map((s) => toStation(s.row));
}

/**
 * 车站坐标（WGS84，铁路足迹地图用，运行时不联网查坐标）。
 * 来源：中国铁路 GTFS 数据集 wensimehrp/chinese-railway-gtfs
 * （CC BY 4.0，坐标源自 OpenStreetMap；release gtfs-20261226-081537），
 * 按电报码与 stations.json 匹配；成都/重庆等主要缺失站以
 * OpenStreetMap Nominatim 补齐（© OpenStreetMap contributors, ODbL）。
 * 覆盖 2974/3423 站（86.9%），src/data/stationCoords.json 约 74KB，
 * 格式 { 电报码: [lat, lng] }（4 位小数）。未覆盖站地图上优雅跳过。
 */
const COORDS = STATION_COORDS as unknown as Record<string, [number, number]>;

export const STATION_COORD_COUNT = Object.keys(COORDS).length;

const CODE_BY_NAME = new Map(DB.map((row) => [row[0], row[3]]));

export interface StationCoord {
  name: string;
  lat: number;
  lng: number;
}

/**
 * 按站名查坐标：精确站名 > 去掉尾缀「站」> 补上尾缀「站」。
 * 查不到（手动输入的站名或坐标未覆盖）返回 null，调用方跳过不报错。
 */
export function stationCoord(rawName: string): StationCoord | null {
  const name = rawName.trim();
  if (!name) return null;
  const candidates = [name];
  if (name.endsWith('站')) candidates.push(name.slice(0, -1));
  else candidates.push(`${name}站`);
  for (const candidate of candidates) {
    const code = CODE_BY_NAME.get(candidate);
    const hit = code ? COORDS[code] : undefined;
    if (hit) return { name: candidate, lat: hit[0], lng: hit[1] };
  }
  return null;
}

const PINYIN_BY_NAME = new Map(DB.map((row) => [row[0], row[1]]));

/** 站名拼音（大写连写，动车卡副标用）；查不到返回 null */
export function stationPinyin(rawName: string): string | null {
  const name = rawName.trim();
  const candidates = [name, name.endsWith('站') ? name.slice(0, -1) : `${name}站`];
  for (const candidate of candidates) {
    const hit = PINYIN_BY_NAME.get(candidate);
    if (hit) return hit.toUpperCase();
  }
  return null;
}
