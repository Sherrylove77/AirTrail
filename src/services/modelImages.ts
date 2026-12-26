import { aircraftModelName } from './aircraft';

/**
 * 机型 / 车型真实侧面图映射（Wikimedia Commons 自由许可照片）。
 * 每张图逐图核过文件页的许可与作者，App 内显示来源小字；
 * 找不到自由许可图的型号不在表内，UI 回退原创 SVG 示意，
 * 不使用不明版权图片。图片走 Commons Special:FilePath 缩略图，
 * 由系统图片缓存，加载失败同样回退 SVG。
 */
export interface ModelImage {
  /** Commons 文件名（不含 File: 前缀） */
  file: string;
  author: string;
  /** 如 CC BY-SA 4.0 / CC BY 2.0 / CC0 */
  license: string;
}

export function commonsThumbUrl(file: string, width = 1024): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}

export function modelImageCredit(image: ModelImage): string {
  return `图：${image.author} · ${image.license} · Wikimedia Commons`;
}

/** 机型全称 → Commons 图（键为 aircraftModelName 的标准全称） */
export const AIRCRAFT_IMAGES: Record<string, ModelImage> = {
  'Boeing 737-800': { file: 'Continental-Boeing-737-800.jpg', author: 'P. Alejandro Diaz', license: 'CC BY-SA 2.5' },
  'Boeing 737 MAX 8': { file: 'Boeing 737-8 MAX (c-n 43300, TC-SMF) 2026-09-15 Andre Gerwing Collection ID 031133.jpg', author: 'André Gerwing', license: 'CC BY-SA 4.0' },
  'Airbus A320': { file: 'Swiss A320.jpg', author: 'Metodi Simeonov', license: 'CC0' },
  'Airbus A320neo': { file: 'CGZ A320neo F-WWID!13154 10mar26 LFBO-2.jpg', author: 'Clément Gruin', license: 'CC BY-SA 4.0' },
  'Airbus A321neo': { file: 'Lufthansa Airbus A321-271NX (D-AIEA) undergoing ground handling at Frankfurt Airport.jpg', author: 'Wiki.cullin', license: 'CC0' },
  'Airbus A330-300': { file: 'Swiss Airbus A330-300 HB-JHF MD2.jpg', author: 'Acroterion', license: 'CC BY-SA 4.0' },
  'Airbus A350-900': { file: 'JA14XJ @ Tokyo Haneda.jpg', author: 'S5A-0043', license: 'CC BY' },
  'Boeing 777-300ER': { file: 'KLM B777-306ER (PH-BVD) taking off from Amsterdam Airport Schiphol.jpg', author: 'Haafie1', license: 'CC0' },
  'Boeing 787-9': { file: 'Qantas (VH-ZNH) Boeing 787-9 Dreamliner departing Sydney Airport (3).jpg', author: 'Bidgee', license: 'CC BY-SA 3.0 AU' },
  'COMAC C919': { file: 'COMAC B-001A May 2017.jpg', author: 'Weimeng', license: 'CC BY-SA 4.0' },
  'COMAC ARJ21': { file: '(SGP-Singapore) TransNusa Comac ARJ21-700 PK-TJD @ Singapore Airshow 2026-02-07.jpg', author: 'S5A-0043', license: 'CC BY' },
  'Airbus A380-800': { file: 'British Airways Airbus A380-800 G-XLEH MD2.jpg', author: 'Acroterion', license: 'CC BY-SA 4.0' },
  'Boeing 747-400': { file: 'Lufthansa 747 400.JPG', author: 'Wi1234', license: 'CC BY-SA 3.0' },
  'Embraer E190': { file: 'JetBlue E190 N306JB on approach to Boston Oct 6 2024.jpg', author: '4300streetcar', license: 'CC BY' },
};

/** 车型 → Commons 图（键为车型大写无空格，如 CR400AF） */
export const TRAIN_IMAGES: Record<string, ModelImage> = {
  CR400AF: { file: 'CR400AF-2024 near Waihuanlu Metro Station in Shanghai, China 20260405.jpg', author: '4084470 0.smil', license: 'CC0' },
  CR400BF: { file: 'CR400BF-5033@FZS (20210613111804).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CR300AF: { file: 'CR300AF-0003 at Shenzhenbei Railway Station 20250629.jpg', author: 'Nissangeniss', license: 'CC BY-SA 4.0' },
  CR300BF: { file: 'CR300BF-0032@DZS (20230402113703).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH380A: { file: 'CRH380A-2541@SHH (20251220132833).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH380B: { file: 'CRH380B-5736@SHH (20251220132703).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH380D: { file: 'CRH380D-1509@JIN (20230418124816).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH2A: { file: 'CRH2A 2460 at Wuxi Railway Station 20250118.jpg', author: 'Fengshaojian', license: 'CC BY-SA 4.0' },
  CRH1A: { file: 'CRH1A-1017 at Changsha South Railway Station 20250525.jpg', author: 'Nissangeniss', license: 'CC BY-SA 4.0' },
  CRH3C: { file: 'CRH3C-3001@VNP (20240629064641).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH5A: { file: 'CRH5A-5037@DLC (20240628112225).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CRH6A: { file: 'CRH6A-0475@NNZ (20240525114724).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
  CR200J: { file: 'CR200J-1042@XAY (20240622175916).jpg', author: 'N509FZ', license: 'CC BY-SA 4.0' },
};

/** 按机型代码或全称查图；同族变体回退到族内代表图时在表里显式登记 */
export function aircraftImage(
  typeCode?: string | null,
  modelText?: string | null,
): ModelImage | null {
  const name = modelText ?? aircraftModelName(typeCode);
  if (name && AIRCRAFT_IMAGES[name]) return AIRCRAFT_IMAGES[name];
  // modelText 可能是 "Boeing 737-85N" 这类细分型，归一到标准全称再查
  const byCode = aircraftModelName(typeCode);
  if (byCode && AIRCRAFT_IMAGES[byCode]) return AIRCRAFT_IMAGES[byCode];
  if (name) {
    const normalized = name
      .replace(/Boeing 737-8\d\w/, 'Boeing 737-800')
      .replace(/Boeing 737-9\d\w/, 'Boeing 737-900')
      .replace(/Airbus A320-\d+\w*/, 'Airbus A320')
      .replace(/Airbus A321-\d+\w*/, 'Airbus A321');
    if (AIRCRAFT_IMAGES[normalized]) return AIRCRAFT_IMAGES[normalized];
  }
  return null;
}

/** 按车型查图：精确优先，其次最长前缀（如 CR400AF-A → CR400AF） */
export function trainImage(model?: string | null): ModelImage | null {
  if (!model) return null;
  const key = model.toUpperCase().replace(/[\s-]/g, '');
  if (TRAIN_IMAGES[key]) return TRAIN_IMAGES[key];
  const prefix = Object.keys(TRAIN_IMAGES)
    .filter((k) => key.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? TRAIN_IMAGES[prefix] : null;
}
