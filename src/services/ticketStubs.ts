import type { Trip } from '../types';
import { endClock } from './flightModel';

/**
 * 票根册数据层（原型，2026-12-26 Emma 拍板并入 AirTrail 验证）。
 * 数据格式从第一天按可迁移设计：独立存储键 + 版本号 + 自包含字段，
 * 验证成立后可整体拆到独立 App。纯本地，不做账号/云同步/钱包发行。
 * 卡面均为原创模板，禁止复制 12306/航司等官方票面与 Logo。
 */

export const TICKET_STUBS_VERSION = 1;

export type TicketKind = 'flight' | 'train' | 'show' | 'movie' | 'other';
export type TicketTemplate = 'emerald' | 'paper' | 'noir' | 'minimal';

export interface TicketStub {
  id: string;
  kind: TicketKind;
  /** 卡面大标题，如「北京 → 上海」或演出/电影名 */
  title: string;
  /** 副标题，如航班号 / 车次 / 场馆 */
  subtitle?: string;
  /** 日期 YYYY-MM-DD */
  date: string;
  /** 时间 HH:mm（可选） */
  time?: string;
  /** 起点（航班/火车） */
  from?: string;
  /** 终点（航班/火车） */
  to?: string;
  /** 场馆（演出/电影/其他） */
  venue?: string;
  seat?: string;
  /** 票价原文，如 ¥580 */
  price?: string;
  companions?: string;
  /** 一句回忆（翻面展示） */
  memory?: string;
  /** 敏感编号（证件号/取票码/条码号），分享图默认打码 */
  secretCode?: string;
  template: TicketTemplate;
  /** 自定义主色（覆盖模板强调色），#RRGGBB */
  accentColor?: string;
  /** 卡面背景照片：App 沙箱内的文件 URI（本机路径，备份时转 base64） */
  photoUri?: string;
  /** 来源行程 id（航班一键生成时记录，去重用） */
  sourceTripId?: string;
  createdAt: number;
  updatedAt: number;
}

export const TICKET_KINDS: { value: TicketKind; label: string; icon: string }[] = [
  { value: 'flight', label: '航班', icon: 'airplane-outline' },
  { value: 'train', label: '火车', icon: 'train-outline' },
  { value: 'show', label: '演唱会/演出', icon: 'musical-notes-outline' },
  { value: 'movie', label: '电影', icon: 'film-outline' },
  { value: 'other', label: '其他活动', icon: 'ticket-outline' },
];

export function kindLabel(kind: TicketKind): string {
  return TICKET_KINDS.find((k) => k.value === kind)?.label ?? '其他活动';
}

/** 4 套原创卡面模板配色 */
export interface TemplateStyle {
  label: string;
  bg: string;
  bgAlt: string;
  text: string;
  dim: string;
  accent: string;
  line: string;
  dark: boolean;
}

export const TICKET_TEMPLATES: Record<TicketTemplate, TemplateStyle> = {
  emerald: {
    label: '深绿鎏金',
    bg: '#0E3B2E',
    bgAlt: '#14503D',
    text: '#F5EFE3',
    dim: 'rgba(245,239,227,0.66)',
    accent: '#C9A45C',
    line: 'rgba(201,164,92,0.55)',
    dark: true,
  },
  paper: {
    label: '米纸复古',
    bg: '#F3E9D2',
    bgAlt: '#EADFC2',
    text: '#3E3423',
    dim: 'rgba(62,52,35,0.62)',
    accent: '#B4653F',
    line: 'rgba(62,52,35,0.35)',
    dark: false,
  },
  noir: {
    label: '黑金演出',
    bg: '#141210',
    bgAlt: '#221E18',
    text: '#F2E8D5',
    dim: 'rgba(242,232,213,0.62)',
    accent: '#D8B36A',
    line: 'rgba(216,179,106,0.5)',
    dark: true,
  },
  minimal: {
    label: '极简白',
    bg: '#FFFFFF',
    bgAlt: '#F4F4F2',
    text: '#1C1C1A',
    dim: 'rgba(28,28,26,0.55)',
    accent: '#0E3B2E',
    line: 'rgba(28,28,26,0.22)',
    dark: false,
  },
};

export const ACCENT_PRESETS = ['#C9A45C', '#B4653F', '#4E7D74', '#7A4E7E', '#3E5C8A', '#A83A4A'];

export function templateFor(stub: Pick<TicketStub, 'template' | 'accentColor'>): TemplateStyle {
  const base = TICKET_TEMPLATES[stub.template] ?? TICKET_TEMPLATES.emerald;
  return stub.accentColor ? { ...base, accent: stub.accentColor } : base;
}

/** 按票种给默认模板 */
export function defaultTemplate(kind: TicketKind): TicketTemplate {
  switch (kind) {
    case 'flight':
      return 'emerald';
    case 'train':
      return 'paper';
    case 'show':
      return 'noir';
    default:
      return 'minimal';
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function optString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v : undefined;
}

const KINDS: TicketKind[] = ['flight', 'train', 'show', 'movie', 'other'];
const TEMPLATES: TicketTemplate[] = ['emerald', 'paper', 'noir', 'minimal'];

/** 校验/清洗一条票根（存储读取与备份恢复共用）；无效返回 null */
export function validateTicketStub(raw: unknown): TicketStub | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  const kind = KINDS.includes(raw.kind as TicketKind) ? (raw.kind as TicketKind) : 'other';
  const template = TEMPLATES.includes(raw.template as TicketTemplate)
    ? (raw.template as TicketTemplate)
    : defaultTemplate(kind);
  const time =
    typeof raw.time === 'string' && /^\d{1,2}:\d{2}$/.test(raw.time) ? raw.time : undefined;
  const accentColor =
    typeof raw.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(raw.accentColor)
      ? raw.accentColor
      : undefined;
  return {
    id: raw.id,
    kind,
    title: raw.title.trim(),
    subtitle: optString(raw.subtitle),
    date: raw.date,
    time,
    from: optString(raw.from),
    to: optString(raw.to),
    venue: optString(raw.venue),
    seat: optString(raw.seat),
    price: optString(raw.price),
    companions: optString(raw.companions),
    memory: optString(raw.memory),
    secretCode: optString(raw.secretCode),
    template,
    accentColor,
    photoUri: optString(raw.photoUri),
    sourceTripId: optString(raw.sourceTripId),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

/** 存储信封（带版本，便于将来迁移） */
export interface TicketStubStore {
  version: number;
  stubs: TicketStub[];
}

export function parseTicketStubStore(raw: unknown): TicketStub[] {
  const list = isRecord(raw) && Array.isArray(raw.stubs) ? raw.stubs : Array.isArray(raw) ? raw : [];
  return list
    .map(validateTicketStub)
    .filter((s): s is TicketStub => s !== null)
    .sort(compareStubs);
}

export function compareStubs(a: TicketStub, b: TicketStub): number {
  const byDate = b.date.localeCompare(a.date);
  if (byDate !== 0) return byDate;
  return (b.time ?? '').localeCompare(a.time ?? '') || b.createdAt - a.createdAt;
}

export function sortStubs(stubs: TicketStub[]): TicketStub[] {
  return [...stubs].sort(compareStubs);
}

/** 年份列表（降序） */
export function stubYears(stubs: TicketStub[]): number[] {
  return [...new Set(stubs.map((s) => Number(s.date.slice(0, 4))))].sort((a, b) => b - a);
}

/** 按年份分组（年份降序，组内日期降序） */
export function groupStubsByYear(
  stubs: TicketStub[],
): { year: number; stubs: TicketStub[] }[] {
  const map = new Map<number, TicketStub[]>();
  for (const stub of sortStubs(stubs)) {
    const year = Number(stub.date.slice(0, 4));
    const list = map.get(year) ?? [];
    list.push(stub);
    map.set(year, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, stubs: list }));
}

export function filterStubs(
  stubs: TicketStub[],
  kind: TicketKind | 'all',
  year: number | 'all',
): TicketStub[] {
  return sortStubs(
    stubs.filter(
      (s) =>
        (kind === 'all' || s.kind === kind) &&
        (year === 'all' || s.date.startsWith(String(year))),
    ),
  );
}

/** 敏感编号打码：保留首尾各 2 位，中间 •••；短码全打码 */
export function maskSecret(code?: string): string | undefined {
  if (!code) return undefined;
  const clean = code.replace(/\s+/g, '');
  if (clean.length <= 6) return '••• •••';
  return `${clean.slice(0, 2)}••• •••${clean.slice(-2)}`;
}

/** 从已有行程一键生成航班票根草稿（id/时间由调用方补） */
export function stubDraftFromTrip(
  trip: Trip,
): Omit<TicketStub, 'id' | 'createdAt' | 'updatedAt'> | null {
  const f = trip.flight;
  if (!f) return null;
  const fromCity = f.dep.city ?? f.dep.iata;
  const toCity = f.arr.city ?? f.arr.iata;
  const depClock = endClock(f.dep, 'best');
  const seatParts = [trip.cabin ? `${trip.cabin} 舱` : null, trip.seat ? `座位 ${trip.seat}` : null]
    .filter(Boolean)
    .join(' · ');
  return {
    kind: 'flight',
    title: `${fromCity} → ${toCity}`,
    subtitle: [f.flightIata, f.airlineName].filter(Boolean).join(' · '),
    date: f.date,
    time: /^\d{1,2}:\d{2}$/.test(depClock) ? depClock : undefined,
    from: `${f.dep.iata}${f.dep.city ? ` ${f.dep.city}` : ''}`,
    to: `${f.arr.iata}${f.arr.city ? ` ${f.arr.city}` : ''}`,
    seat: seatParts || undefined,
    template: 'emerald',
    sourceTripId: trip.id,
  };
}
