import type { TicketStub } from './ticketStubs';

/**
 * 动车记录数据层（轻量版，2026-12-26 Emma 拍板）。
 * 守住不臃肿：手动记录 + 出发提醒 + 足迹统计 + 票根生成；
 * 不接 12306、不查时刻表/正晚点、无实时位置、不塞全国车站库
 * （站名手动输入，常用站从历史记录提取建议）。
 * 独立存储键 + 版本信封，与航班 Trip 完全分离，互不污染统计。
 */

export const TRAIN_TRIPS_VERSION = 1;

export interface TrainTrip {
  id: string;
  /** 车次，如 G1234 / D5678 */
  trainNo: string;
  fromStation: string;
  toStation: string;
  /** 出发日期 YYYY-MM-DD（本地时间） */
  depDate: string;
  /** 出发时间 HH:mm（本地时间） */
  depTime: string;
  /** 到达日期 YYYY-MM-DD（跨夜车次为次日） */
  arrDate: string;
  /** 到达时间 HH:mm */
  arrTime: string;
  /** 车型，如 CR400AF / CRH380A（可选，旧数据无此字段） */
  trainModel?: string;
  seat?: string;
  /** 票价原文，如 ¥553 */
  price?: string;
  companions?: string;
  note?: string;
  /** 手动标记取消（不被时间推导覆盖） */
  cancelled?: boolean;
  /** 出发前提醒提前量（分钟），null 表示关闭 */
  reminderLeadMin?: number | null;
  /** 本机通知 id，备份时清空、恢复时重排 */
  reminderId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export type TrainStatus = 'upcoming' | 'running' | 'arrived' | 'cancelled';

export const TRAIN_STATUS_LABEL: Record<TrainStatus, string> = {
  upcoming: '待出发',
  running: '行驶中',
  arrived: '已到达',
  cancelled: '已取消',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{1,2}:\d{2}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function optString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function normalizeTime(v: unknown): string | null {
  if (typeof v !== 'string' || !TIME_RE.test(v.trim())) return null;
  const [h, m] = v.trim().split(':').map(Number);
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** 校验/清洗一条动车行程（存储读取与备份恢复共用）；无效返回 null */
export function validateTrainTrip(raw: unknown): TrainTrip | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  const trainNo = optString(raw.trainNo);
  const fromStation = optString(raw.fromStation);
  const toStation = optString(raw.toStation);
  if (!trainNo || !fromStation || !toStation) return null;
  if (typeof raw.depDate !== 'string' || !DATE_RE.test(raw.depDate)) return null;
  if (typeof raw.arrDate !== 'string' || !DATE_RE.test(raw.arrDate)) return null;
  const depTime = normalizeTime(raw.depTime);
  const arrTime = normalizeTime(raw.arrTime);
  if (!depTime || !arrTime) return null;
  return {
    id: raw.id,
    trainNo: trainNo.toUpperCase(),
    fromStation,
    toStation,
    depDate: raw.depDate,
    depTime,
    arrDate: raw.arrDate,
    arrTime,
    trainModel: optString(raw.trainModel)?.toUpperCase(),
    seat: optString(raw.seat),
    price: optString(raw.price),
    companions: optString(raw.companions),
    note: optString(raw.note),
    cancelled: raw.cancelled === true ? true : undefined,
    reminderLeadMin:
      typeof raw.reminderLeadMin === 'number' && raw.reminderLeadMin > 0
        ? raw.reminderLeadMin
        : null,
    reminderId: typeof raw.reminderId === 'string' && raw.reminderId ? raw.reminderId : null,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

/** 本地钟面时间 → epoch 毫秒（动车均为国内本地时间，按设备时区解释） */
export function trainDepMs(trip: Pick<TrainTrip, 'depDate' | 'depTime'>): number {
  const [y, m, d] = trip.depDate.split('-').map(Number);
  const [h, min] = trip.depTime.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
}

export function trainArrMs(trip: Pick<TrainTrip, 'arrDate' | 'arrTime'>): number {
  const [y, m, d] = trip.arrDate.split('-').map(Number);
  const [h, min] = trip.arrTime.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
}

/** 行程时长（分钟）；到达不晚于出发时返回 null（录入错误） */
export function trainDurationMin(trip: TrainTrip): number | null {
  const diff = Math.round((trainArrMs(trip) - trainDepMs(trip)) / 60000);
  return diff > 0 ? diff : null;
}

export interface TrainTimes {
  depDate: string;
  depTime: string;
  arrDate: string;
  arrTime: string;
}

/** 规范化 HH:mm（补零）；非法返回 null。时间选择器产出与旧手输数据共用。 */
export function normalizeClock(value: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${match[2]}`;
}

/**
 * 出发/到达时间校验（表单保存前调用）：到达必须晚于出发，支持跨天。
 * 合法返回 null，否则返回给用户看的中文提示。
 */
export function trainTimeError(times: TrainTimes): string | null {
  if (!normalizeClock(times.depTime)) return '请选择出发时间';
  if (!normalizeClock(times.arrTime)) return '请选择到达时间';
  if (trainArrMs(times) <= trainDepMs(times)) {
    return times.arrDate <= times.depDate
      ? '到达时间要晚于出发时间；跨夜车次请把到达日期改到次日'
      : '到达时间要晚于出发时间，请检查日期与时间';
  }
  return null;
}

/** 状态按时间推导；手动取消不被时间覆盖 */
export function trainStatus(trip: TrainTrip, now: number): TrainStatus {
  if (trip.cancelled) return 'cancelled';
  if (now < trainDepMs(trip)) return 'upcoming';
  if (now < trainArrMs(trip)) return 'running';
  return 'arrived';
}

export function compareTrainTrips(a: TrainTrip, b: TrainTrip): number {
  return trainDepMs(a) - trainDepMs(b) || a.createdAt - b.createdAt;
}

export function sortTrainTrips(trips: TrainTrip[]): TrainTrip[] {
  return [...trips].sort(compareTrainTrips);
}

/** 存储信封（带版本，便于将来迁移） */
export interface TrainTripStore {
  version: number;
  trips: TrainTrip[];
}

export function parseTrainTripStore(raw: unknown): TrainTrip[] {
  const list = isRecord(raw) && Array.isArray(raw.trips) ? raw.trips : Array.isArray(raw) ? raw : [];
  return sortTrainTrips(
    list.map(validateTrainTrip).filter((t): t is TrainTrip => t !== null),
  );
}

/** 列表分组：待出发（含行驶中，出发时间升序）/ 已完成（含已到达与已取消，降序） */
export function groupTrainTrips(
  trips: TrainTrip[],
  now: number,
): { upcoming: TrainTrip[]; done: TrainTrip[] } {
  const upcoming: TrainTrip[] = [];
  const done: TrainTrip[] = [];
  for (const trip of trips) {
    const status = trainStatus(trip, now);
    if (status === 'upcoming' || status === 'running') upcoming.push(trip);
    else done.push(trip);
  }
  upcoming.sort(compareTrainTrips);
  done.sort((a, b) => compareTrainTrips(b, a));
  return { upcoming, done };
}

/**
 * 常用站建议：从历史记录的出发/到达站提取，按出现次数降序、
 * 最近使用优先；query 非空时只保留包含该子串的站名。
 */
export function stationSuggestions(
  trips: TrainTrip[],
  query: string,
  limit = 6,
): string[] {
  const stats = new Map<string, { count: number; lastUsed: number }>();
  for (const trip of trips) {
    for (const station of [trip.fromStation, trip.toStation]) {
      const entry = stats.get(station) ?? { count: 0, lastUsed: 0 };
      entry.count += 1;
      entry.lastUsed = Math.max(entry.lastUsed, trainDepMs(trip));
      stats.set(station, entry);
    }
  }
  const q = query.trim();
  return [...stats.entries()]
    .filter(([station]) => !q || station.includes(q))
    .sort((a, b) => b[1].count - a[1].count || b[1].lastUsed - a[1].lastUsed)
    .slice(0, limit)
    .map(([station]) => station);
}

export interface RailStats {
  /** 已到达段数（不含取消） */
  completedCount: number;
  /** 待出发 + 行驶中段数 */
  upcomingCount: number;
  cancelledCount: number;
  /** 已到达总时长（分钟） */
  totalMinutes: number;
  /** 到访车站数（已到达） */
  stationCount: number;
  /** 常乘路线（已到达，按次数降序） */
  routes: { route: string; from: string; to: string; count: number }[];
  /** 最长一段（已到达） */
  longest: { route: string; minutes: number } | null;
}

/** 铁路足迹统计，与飞行里程完全分开 */
export function computeRailStats(trips: TrainTrip[], now: number): RailStats {
  let completedCount = 0;
  let upcomingCount = 0;
  let cancelledCount = 0;
  let totalMinutes = 0;
  const stations = new Set<string>();
  const routeCounts = new Map<string, { from: string; to: string; count: number }>();
  let longest: RailStats['longest'] = null;

  for (const trip of trips) {
    const status = trainStatus(trip, now);
    if (status === 'cancelled') {
      cancelledCount += 1;
      continue;
    }
    if (status === 'upcoming' || status === 'running') {
      upcomingCount += 1;
      continue;
    }
    completedCount += 1;
    stations.add(trip.fromStation);
    stations.add(trip.toStation);
    const route = `${trip.fromStation} → ${trip.toStation}`;
    const entry = routeCounts.get(route) ?? { from: trip.fromStation, to: trip.toStation, count: 0 };
    entry.count += 1;
    routeCounts.set(route, entry);
    const minutes = trainDurationMin(trip);
    if (minutes != null) {
      totalMinutes += minutes;
      if (!longest || minutes > longest.minutes) longest = { route, minutes };
    }
  }

  return {
    completedCount,
    upcomingCount,
    cancelledCount,
    totalMinutes,
    stationCount: stations.size,
    routes: [...routeCounts.entries()]
      .map(([route, v]) => ({ route, ...v }))
      .sort((a, b) => b.count - a.count || a.route.localeCompare(b.route)),
    longest,
  };
}

/** 动车行程在票根册中的来源标记（与航班 sourceTripId 区分，去重用） */
export function trainStubSourceId(tripId: string): string {
  return `train:${tripId}`;
}

/** 从动车行程一键生成火车票根草稿（id/时间由调用方补） */
export function stubDraftFromTrainTrip(
  trip: TrainTrip,
): Omit<TicketStub, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    kind: 'train',
    title: `${trip.fromStation} → ${trip.toStation}`,
    subtitle: trip.trainModel ? `${trip.trainNo} · ${trip.trainModel}` : trip.trainNo,
    date: trip.depDate,
    time: trip.depTime,
    from: trip.fromStation,
    to: trip.toStation,
    seat: trip.seat,
    price: trip.price,
    companions: trip.companions,
    memory: trip.note,
    template: 'paper',
    sourceTripId: trainStubSourceId(trip.id),
  };
}

/** 动车添加表单的空白状态（保存成功后整体重置用，含时间与车型） */
export interface TrainFormState {
  trainNo: string;
  fromStation: string;
  toStation: string;
  depDate: string;
  depTime: string;
  arrDate: string;
  arrTime: string;
  trainModel: string;
  seat: string;
  price: string;
  companions: string;
  note: string;
  reminder: number;
  cancelled: 'yes' | 'no';
}

export function blankTrainFormState(today: string, defaultReminderMin: number): TrainFormState {
  return {
    trainNo: '',
    fromStation: '',
    toStation: '',
    depDate: today,
    depTime: '',
    arrDate: today,
    arrTime: '',
    trainModel: '',
    seat: '',
    price: '',
    companions: '',
    note: '',
    reminder: defaultReminderMin,
    cancelled: 'no',
  };
}
