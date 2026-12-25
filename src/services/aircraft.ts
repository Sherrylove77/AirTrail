/**
 * 机型代码（ICAO / IATA）到常见机型名称的映射。
 * 数据源常只给 A21N、B738 这类代码，这里补成可读名称。
 */
const MODEL_NAMES: Record<string, string> = {
  A19N: 'Airbus A319neo',
  A20N: 'Airbus A320neo',
  A21N: 'Airbus A321neo',
  A318: 'Airbus A318',
  A319: 'Airbus A319',
  A320: 'Airbus A320',
  A321: 'Airbus A321',
  A332: 'Airbus A330-200',
  A333: 'Airbus A330-300',
  A338: 'Airbus A330-800',
  A339: 'Airbus A330-900',
  A342: 'Airbus A340-200',
  A343: 'Airbus A340-300',
  A345: 'Airbus A340-500',
  A346: 'Airbus A340-600',
  A359: 'Airbus A350-900',
  A35K: 'Airbus A350-1000',
  A388: 'Airbus A380-800',
  BCS1: 'Airbus A220-100',
  BCS3: 'Airbus A220-300',
  B731: 'Boeing 737-100',
  B732: 'Boeing 737-200',
  B733: 'Boeing 737-300',
  B734: 'Boeing 737-400',
  B735: 'Boeing 737-500',
  B736: 'Boeing 737-600',
  B737: 'Boeing 737-700',
  B738: 'Boeing 737-800',
  B739: 'Boeing 737-900',
  B37M: 'Boeing 737 MAX 7',
  B38M: 'Boeing 737 MAX 8',
  B39M: 'Boeing 737 MAX 9',
  B3XM: 'Boeing 737 MAX 10',
  B744: 'Boeing 747-400',
  B748: 'Boeing 747-8',
  B752: 'Boeing 757-200',
  B753: 'Boeing 757-300',
  B762: 'Boeing 767-200',
  B763: 'Boeing 767-300',
  B764: 'Boeing 767-400',
  B772: 'Boeing 777-200',
  B773: 'Boeing 777-300',
  B77L: 'Boeing 777-200LR',
  B77W: 'Boeing 777-300ER',
  B788: 'Boeing 787-8',
  B789: 'Boeing 787-9',
  B78X: 'Boeing 787-10',
  E170: 'Embraer E170',
  E175: 'Embraer E175',
  E190: 'Embraer E190',
  E195: 'Embraer E195',
  E290: 'Embraer E190-E2',
  E295: 'Embraer E195-E2',
  CRJ2: 'Bombardier CRJ200',
  CRJ7: 'Bombardier CRJ700',
  CRJ9: 'Bombardier CRJ900',
  CRJX: 'Bombardier CRJ1000',
  AT43: 'ATR 42',
  AT72: 'ATR 72',
  AT76: 'ATR 72-600',
  DH8A: 'De Havilland Dash 8-100',
  DH8B: 'De Havilland Dash 8-200',
  DH8C: 'De Havilland Dash 8-300',
  DH8D: 'De Havilland Dash 8-400',
  C919: 'COMAC C919',
  ARJ2: 'COMAC ARJ21',
  MA60: '西安 MA60',
  // IATA 机型码（aviationstack 有时给这类）
  '320': 'Airbus A320',
  '321': 'Airbus A321',
  '32N': 'Airbus A320neo',
  '32Q': 'Airbus A321neo',
  '332': 'Airbus A330-200',
  '333': 'Airbus A330-300',
  '359': 'Airbus A350-900',
  '388': 'Airbus A380-800',
  '738': 'Boeing 737-800',
  '739': 'Boeing 737-900',
  '7M8': 'Boeing 737 MAX 8',
  '77W': 'Boeing 777-300ER',
  '788': 'Boeing 787-8',
  '789': 'Boeing 787-9',
};

/** 机型代码转可读名称；未知代码原样返回，空值返回 null。 */
export function aircraftModelName(typeCode?: string | null): string | null {
  if (!typeCode) return null;
  const code = typeCode.trim().toUpperCase();
  if (!code) return null;
  return MODEL_NAMES[code] ?? code;
}

/** 规范化注册号：去空格、转大写；非法返回 null。 */
export function normalizeRegistration(value?: string | null): string | null {
  if (!value) return null;
  const reg = value.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9][A-Z0-9-]{1,9}$/.test(reg)) return null;
  return reg;
}
