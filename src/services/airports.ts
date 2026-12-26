import AIRPORTS from '../data/airports.json';
import type { AirportRef } from '../types';

/** [名称, 城市, ISO2 国家码, 纬度, 经度, ICAO] */
type AirportRow = [string, string, string, number, number, string];

const DB = AIRPORTS as unknown as Record<string, AirportRow>;

export function getAirport(iata?: string | null): AirportRef | null {
  if (!iata) return null;
  const code = iata.trim().toUpperCase();
  const row = DB[code];
  if (!row) return { iata: code };
  return {
    iata: code,
    name: row[0],
    city: row[1] ? row[1].replace(/\s*\([^)]*\)\s*$/, '') : undefined,
    country: row[2] || undefined,
    lat: row[3],
    lng: row[4],
    icao: row[5] || undefined,
  };
}

export function countryName(iso2?: string | null): string {
  if (!iso2) return '';
  try {
    const names = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
    return names.of(iso2.toUpperCase()) ?? iso2;
  } catch {
    return iso2;
  }
}

/** ISO 3166-1 alpha-2 国家码转国旗 emoji（区域指示符号）。 */
export function flagEmoji(iso2?: string | null): string {
  if (!iso2 || iso2.length !== 2) return '🏳️';
  const code = iso2.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function airportTitle(a: AirportRef): string {
  if (a.city && a.name) return `${a.city} · ${a.name}`;
  return a.name ?? a.city ?? a.iata;
}

const COMMON_COUNTRIES = ['CN', 'HK', 'MO', 'TW', 'US', 'JP', 'KR', 'GB', 'FR', 'DE', 'AU', 'CA', 'SG', 'TH', 'MY'];

/** 全部国家/地区代码：常用在前，其余按中文名排序。 */
export function allCountryCodes(): string[] {
  const codes = new Set(Object.values(DB).map((row) => row[2]).filter(Boolean));
  const rest = [...codes]
    .filter((c) => !COMMON_COUNTRIES.includes(c))
    .sort((a, b) => countryName(a).localeCompare(countryName(b), 'zh-CN'));
  return [...COMMON_COUNTRIES.filter((c) => codes.has(c)), ...rest];
}

/**
 * 常用机场中文名别名（机场库只有英文名/城市，中文模糊查询靠这张表）。
 * 覆盖国内主要机场 + 港澳台 + 热门国际目的地；未收录的机场仍可按
 * 三字码、英文名/城市搜索。
 */
const ZH_ALIASES: Record<string, string> = {
  PEK: '北京首都', PKX: '北京大兴', SHA: '上海虹桥', PVG: '上海浦东',
  CAN: '广州白云', SZX: '深圳宝安', CTU: '成都双流', TFU: '成都天府',
  KMG: '昆明长水', XIY: '西安咸阳', CKG: '重庆江北', HGH: '杭州萧山',
  NKG: '南京禄口', WUH: '武汉天河', CSX: '长沙黄花', XMN: '厦门高崎',
  TSN: '天津滨海', CGO: '郑州新郑', TAO: '青岛胶东', DLC: '大连周水子',
  SHE: '沈阳桃仙', HRB: '哈尔滨太平', CGQ: '长春龙嘉', TYN: '太原武宿',
  SJW: '石家庄正定', HET: '呼和浩特白塔', URC: '乌鲁木齐地窝堡',
  LHW: '兰州中川', XNN: '西宁曹家堡', INC: '银川河东', LXA: '拉萨贡嘎',
  KWE: '贵阳龙洞堡', NNG: '南宁吴圩', HAK: '海口美兰', SYX: '三亚凤凰',
  FOC: '福州长乐', TNA: '济南遥墙', HFE: '合肥新桥', KHN: '南昌昌北',
  WNZ: '温州龙湾', NGB: '宁波栎社', WUX: '无锡苏南硕放', CZX: '常州奔牛',
  YNT: '烟台蓬莱', WEH: '威海大水泊', KWL: '桂林两江', LJG: '丽江三义',
  DLU: '大理', JHG: '西双版纳嘎洒', DIG: '迪庆香格里拉', ZHY: '中卫沙坡头',
  YIH: '宜昌三峡', ENH: '恩施许家坪', DYG: '张家界荷花', LLF: '永州零陵',
  HNY: '衡阳南岳', CGD: '常德桃花源', JIU: '九江庐山', JDZ: '景德镇罗家',
  KOW: '赣州黄金', JGS: '井冈山', SWA: '揭阳潮汕', ZUH: '珠海金湾',
  FUO: '佛山沙堤', HUZ: '惠州平潭', MXZ: '梅州梅县', LZH: '柳州白莲',
  BAV: '包头东河', DSN: '鄂尔多斯伊金霍洛', HLD: '呼伦贝尔海拉尔',
  YNJ: '延吉朝阳川', MDG: '牡丹江海浪', JMU: '佳木斯东郊', DQA: '大庆萨尔图',
  NDG: '齐齐哈尔三家子', KHG: '喀什', AKU: '阿克苏红旗坡', KRL: '库尔勒梨城',
  HMI: '哈密', AAT: '阿勒泰雪都', KRY: '克拉玛依古海', YIN: '伊宁',
  HTN: '和田昆冈', IQM: '且末玉都', RQA: '若羌楼兰', YZY: '张掖甘州',
  JGN: '嘉峪关酒泉', DNH: '敦煌莫高', GXH: '甘南夏河', JIC: '金昌金川',
  LNL: '陇南成县', THQ: '天水麦积山', IQN: '庆阳', ENY: '延安南泥湾',
  UYN: '榆林榆阳', HZG: '汉中城固', AKA: '安康富强', WDS: '十堰武当山',
  XFN: '襄阳刘集', SHS: '荆州沙市', YTY: '扬州泰州', NTG: '南通兴东',
  YNZ: '盐城南洋', HIA: '淮安涟水', LYG: '连云港花果山', XUZ: '徐州观音',
  TXN: '黄山屯溪', AQG: '安庆天柱山', FUG: '阜阳', BFY: '蚌埠腾湖',
  JJN: '泉州晋江', WUS: '武夷山', LCX: '龙岩冠豸山', SQJ: '三明沙县',
  YIW: '义乌', HSN: '舟山普陀山', JUZ: '衢州', HYN: '台州路桥',
  WEF: '潍坊', LYI: '临沂启阳', JNG: '济宁大安', DOY: '东营胜利',
  BZX: '巴中恩阳', MIG: '绵阳南郊', YBP: '宜宾五粮液', LZO: '泸州云龙',
  NAO: '南充高坪', GYS: '广元盘龙', DZH: '达州金垭', 
  HKG: '香港国际机场', MFM: '澳门国际机场', TPE: '台北桃园', TSA: '台北松山',
  KHH: '高雄小港', RMQ: '台中清泉岗', TNN: '台南', HUN: '花莲', TTT: '台东',
  NRT: '东京成田', HND: '东京羽田', KIX: '大阪关西', NGO: '名古屋中部',
  FUK: '福冈', CTS: '札幌新千岁', OKA: '冲绳那霸', ICN: '首尔仁川',
  GMP: '首尔金浦', PUS: '釜山金海', CJU: '济州', BKK: '曼谷素万那普',
  DMK: '曼谷廊曼', HKT: '普吉', CNX: '清迈', SIN: '新加坡樟宜',
  KUL: '吉隆坡', PEN: '槟城', CGK: '雅加达', DPS: '巴厘岛登巴萨',
  MNL: '马尼拉', HAN: '河内内排', SGN: '胡志明市新山一', DAD: '岘港',
  RGN: '仰光', KTI: '金边德崇', VTE: '万象瓦岱', DEL: '新德里', BOM: '孟买',
  DXB: '迪拜', DOH: '多哈哈马德', IST: '伊斯坦布尔', LHR: '伦敦希思罗',
  LGW: '伦敦盖特威克', CDG: '巴黎戴高乐', FRA: '法兰克福', MUC: '慕尼黑',
  AMS: '阿姆斯特丹史基浦', MAD: '马德里', BCN: '巴塞罗那', FCO: '罗马菲乌米奇诺',
  ZRH: '苏黎世', VIE: '维也纳', CPH: '哥本哈根', HEL: '赫尔辛基万塔',
  JFK: '纽约肯尼迪', EWR: '纽约纽瓦克', LAX: '洛杉矶', SFO: '旧金山',
  SEA: '西雅图', ORD: '芝加哥奥黑尔', BOS: '波士顿洛根', IAD: '华盛顿杜勒斯',
  YVR: '温哥华', YYZ: '多伦多皮尔逊', SYD: '悉尼', MEL: '墨尔本',
  BNE: '布里斯班', PER: '珀斯', AKL: '奥克兰', MLE: '马累马尔代夫',
  CMB: '科伦坡', KTM: '加德满都', UBN: '乌兰巴托成吉思汗', VVO: '符拉迪沃斯托克海参崴',
  SVO: '莫斯科谢列梅捷沃',
};

export function airportZhName(iata?: string | null): string | undefined {
  if (!iata) return undefined;
  return ZH_ALIASES[iata.trim().toUpperCase()];
}

export interface AirportSearchResult {
  airport: AirportRef;
  /** 中文别名（收录时） */
  zh?: string;
}

interface AirportIndexEntry {
  code: string;
  row: AirportRow;
  zh?: string;
  nameLower: string;
  cityLower: string;
}

let airportIndex: AirportIndexEntry[] | null = null;

function getAirportIndex(): AirportIndexEntry[] {
  if (!airportIndex) {
    airportIndex = Object.entries(DB).map(([code, row]) => ({
      code,
      row,
      zh: ZH_ALIASES[code],
      nameLower: row[0].toLowerCase(),
      cityLower: row[1].toLowerCase(),
    }));
  }
  return airportIndex;
}

const HOME_COUNTRIES = new Set(['CN', 'HK', 'TW', 'MO']);

/**
 * 机场搜索：三字码精确 > 中文名精确 > 三字码前缀 > 中文名前缀 >
 * 英文城市/名称前缀 > 中文名包含 > 英文包含 > ICAO 前缀；
 * 历史常用机场加权靠前，同分国内机场优先。
 * 空查询返回常用机场（无历史时为空）。
 */
export function searchAirports(
  query: string,
  options: { limit?: number; frequentCodes?: string[] } = {},
): AirportSearchResult[] {
  const limit = options.limit ?? 8;
  const frequent = (options.frequentCodes ?? []).map((c) => c.toUpperCase());
  const q = query.trim();
  if (!q) {
    return frequent
      .filter((code) => DB[code])
      .slice(0, limit)
      .map((code) => ({ airport: getAirport(code)!, zh: ZH_ALIASES[code] }));
  }
  const upper = q.toUpperCase();
  const lower = q.toLowerCase();
  const frequentSet = new Set(frequent);
  const scored: { entry: AirportIndexEntry; score: number }[] = [];
  for (const entry of getAirportIndex()) {
    const { code, row, zh, nameLower, cityLower } = entry;
    let score = -1;
    if (code === upper) score = 100;
    else if (zh && zh === q) score = 94;
    else if (/^[A-Z]{1,2}$/.test(upper) && code.startsWith(upper)) score = 86;
    else if (zh && zh.startsWith(q)) score = 82;
    else if (cityLower.startsWith(lower) || nameLower.startsWith(lower)) score = 76;
    else if (zh && zh.includes(q)) score = 66;
    else if (cityLower.includes(lower) || nameLower.includes(lower)) score = 56;
    else if (row[5] && row[5].startsWith(upper) && upper.length >= 3) score = 50;
    if (score < 0) continue;
    if (frequentSet.has(code) && score < 100) score += 10;
    scored.push({ entry, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      Number(HOME_COUNTRIES.has(b.entry.row[2])) - Number(HOME_COUNTRIES.has(a.entry.row[2])) ||
      a.entry.code.localeCompare(b.entry.code),
  );
  return scored.slice(0, limit).map(({ entry }) => ({
    airport: getAirport(entry.code)!,
    zh: entry.zh,
  }));
}
