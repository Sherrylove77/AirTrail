export type FlightStatus =
  | 'scheduled'
  | 'active'
  | 'landed'
  | 'cancelled'
  | 'diverted'
  | 'incident'
  | 'unknown';

export interface AirportRef {
  iata: string;
  icao?: string;
  name?: string;
  city?: string;
  /** ISO 3166-1 alpha-2 */
  country?: string;
  /** IANA 时区，例如 Asia/Shanghai */
  timezone?: string;
  lat?: number;
  lng?: number;
}

export interface FlightEnd extends AirportRef {
  terminal?: string | null;
  gate?: string | null;
  /** 行李转盘（仅到达） */
  baggage?: string | null;
  /** 计划时间，epoch 毫秒 */
  scheduled?: number | null;
  /** 计划时间的当地钟面时间 "HH:mm"，仅在没有精确时间戳时存在（未来航班） */
  scheduledLocal?: string | null;
  estimated?: number | null;
  actual?: number | null;
  delayMin?: number | null;
}

export interface LivePosition {
  lat: number;
  lng: number;
  altitudeM: number | null;
  speedKmh: number | null;
  heading: number | null;
  /** 垂直速度，米/秒 */
  verticalRate: number | null;
  onGround: boolean;
  /** 位置数据时间，epoch 毫秒 */
  updatedAt: number;
  icao24?: string | null;
  squawk?: string | null;
  /** 飞机注册国籍（OpenSky 提供） */
  originCountry?: string | null;
  source: 'adsb.lol' | 'opensky' | 'demo' | 'aviationstack';
}

export interface AircraftInfo {
  registration?: string | null;
  typeCode?: string | null;
  modelText?: string | null;
  icao24?: string | null;
  /** 注册国籍（OpenSky 提供） */
  originCountry?: string | null;
  /** 制造商（adsbdb 按注册号补全） */
  manufacturer?: string | null;
  /** 注册运营方（adsbdb 按注册号补全） */
  owner?: string | null;
  /** 飞机照片 URL（adsbdb 提供） */
  photoUrl?: string | null;
}

export interface Flight {
  flightIata: string;
  flightIcao?: string | null;
  flightNumber?: string | null;
  airlineIata?: string | null;
  airlineIcao?: string | null;
  airlineName?: string | null;
  codeshare?: { airlineName?: string | null; flightIata?: string | null } | null;
  /** 出发日期（出发机场当地时间）YYYY-MM-DD */
  date: string;
  status: FlightStatus;
  dep: FlightEnd;
  arr: FlightEnd;
  durationMin?: number | null;
  live?: LivePosition | null;
  aircraft?: AircraftInfo | null;
  source: 'realtime' | 'future' | 'demo' | 'manual';
  fetchedAt: number;
}

export type ChangeField =
  | 'depGate'
  | 'depTerminal'
  | 'arrGate'
  | 'arrTerminal'
  | 'arrBaggage'
  | 'depTime'
  | 'arrTime'
  | 'status';

export interface FlightChange {
  field: ChangeField;
  label: string;
  from: string;
  to: string;
  at: number;
}

export interface Trip {
  id: string;
  flightIata: string;
  date: string;
  /** 用户填写的出发机场三字码（查询未来航班时需要） */
  depIata?: string | null;
  createdAt: number;
  /** 最近一次航班快照，尚未查询成功时为 null */
  flight: Flight | null;
  changes: FlightChange[];
  /** 起飞前提醒提前量（分钟），null 表示关闭 */
  reminderLeadMin?: number | null;
  reminderId?: string | null;
  /** 最近一次向接口查询的时间（毫秒），用于控制重试频率 */
  lastTriedAt?: number;
  /** 本机实时位置轨迹（飞行中逐点累积），用于绘制实际飞行路径 */
  trace?: TracePoint[] | null;
  /** 登机牌：舱位代码，如 Y / W / C / F（手动填写） */
  cabin?: string | null;
  /** 登机牌：座位号，如 20A（手动填写） */
  seat?: string | null;
}

/** 护照 / 身份证件（手动录入，仅存本机） */
export interface PassportDoc {
  id: string;
  /** 签发国 ISO 3166-1 alpha-2 */
  country: string;
  kind: 'passport' | 'id';
  holderName?: string;
  number?: string;
  placeOfIssue?: string;
  /** 有效期至 YYYY-MM-DD */
  validUntil?: string;
  createdAt: number;
}

/** 签证 / 出入境章（手动录入，仅存本机） */
export interface VisaDoc {
  id: string;
  /** 目的国 ISO 3166-1 alpha-2 */
  country: string;
  kind: 'visa' | 'stamp';
  /** 签证类别，如 F1 / 旅游 */
  category?: string;
  /** 入境次数 */
  entries?: 'SINGLE' | 'DOUBLE' | 'MULTIPLE';
  number?: string;
  /** 签发日期 YYYY-MM-DD */
  issueDate?: string;
  /** 有效期至 YYYY-MM-DD */
  expiryDate?: string;
  note?: string;
  createdAt: number;
}

/** 轨迹点：位置 + 记录时间 */
export interface TracePoint {
  lat: number;
  lng: number;
  t: number;
}

/** 足迹页与地图页共用的出行模式（飞行 / 铁路），本地持久化记住选择 */
export type TransportMode = 'flight' | 'rail';

export interface Settings {
  dataSource: 'live' | 'demo';
  /** 自动刷新最短间隔下限（分钟），0 表示关闭；实际间隔按分阶段策略取较大值 */
  autoRefreshMin: number;
  /** 新行程的默认提醒提前量（分钟），0 表示关闭 */
  defaultReminderMin: number;
  /** 旅客姓名，用于登机牌与护照 */
  travelerName: string;
  /** 足迹页组件顺序（id 数组，见 services/footprintOrder） */
  footprintOrder: string[];
  /** 足迹/地图当前模式，切换后记住 */
  transportMode: TransportMode;
}

export interface WeatherNow {
  tempC: number;
  code: number;
  windKmh: number;
  humidity: number | null;
  fetchedAt: number;
}
