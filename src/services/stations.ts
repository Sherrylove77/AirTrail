import STATIONS from '../data/stations.json';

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
