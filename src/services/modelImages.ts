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
  // 仅收录许可已在 Commons 文件页核实者；其余车型回退 SVG 示意，
  // 待逐图确认许可版本后再补（CR300AF/BF、CRH380A/B/D、CRH2A、
  // CRH5A、CRH6A、CR200J 的候选图许可版本未能从页面文本核实）
  CR400AF: { file: 'CR400AF-2024 near Waihuanlu Metro Station in Shanghai, China 20260405.jpg', author: '4084470 0.smil', license: 'CC0' },
  CR400BF: { file: 'CR400BF-3088 near Waihuanlu Metro Station in Shanghai, China 20260405.jpg', author: '4084470 0.smil', license: 'CC0' },
  CRH3C: { file: 'CRH3C-3060 EMU at Guangzhou South Railway Station.jpg', author: 'Baycrest', license: 'CC BY-SA 2.5' },
  CRH1A: { file: "CRH1A high-speed train at Shenzhen railway station's platform 1.jpg", author: 'Timothytyy', license: 'CC BY-SA 4.0' },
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

/**
 * 品牌插画（生图工作室交付，米纸底深绿线鎏金侧面图，assets/models/*.webp）。
 * 列表与收藏统一用插画保证风格一致；详情页保留真实照片（带来源），
 * 无照片时用插画。插画为展示用示意，不标注实拍/精确。
 * 变体归一到族内代表型；无匹配返回 null，UI 回退 SVG，不显示错图。
 */
export type AircraftArtSlug =
  | '737-800' | '737-max-8' | 'a319' | 'a320' | 'a321' | 'e190'
  | 'c919' | 'arj21' | 'a330' | '767' | '777' | '787'
  | 'a350' | '747' | 'a380' | 'a340';

export type TrainArtSlug =
  | 'cr400af' | 'cr400bf' | 'cr300af' | 'cr300bf'
  | 'crh380a' | 'crh380b' | 'crh380d' | 'crh3c'
  | 'crh1a' | 'crh1e' | 'crh2a' | 'crh2c'
  | 'crh5a' | 'crh6a' | 'cr200j' | 'crh2g';

export function aircraftArtSlug(
  typeCode?: string | null,
  modelText?: string | null,
): AircraftArtSlug | null {
  const name = (modelText ?? aircraftModelName(typeCode) ?? '').toUpperCase();
  const code = (typeCode ?? '').toUpperCase();
  const text = `${name} ${code}`;
  if (/737\s*MAX|B3[789]M|B3XM/.test(text)) return '737-max-8';
  if (/737|B73\d/.test(text)) return '737-800';
  if (/A319|A19N/.test(text)) return 'a319';
  if (/A320|A20N/.test(text)) return 'a320';
  if (/A321|A21N/.test(text)) return 'a321';
  if (/A330|A33\d/.test(text)) return 'a330';
  if (/A340|A34\d/.test(text)) return 'a340';
  if (/A350|A35[9K]/.test(text)) return 'a350';
  if (/A380|A388/.test(text)) return 'a380';
  if (/747|B74\d/.test(text)) return '747';
  if (/767|B76\d/.test(text)) return '767';
  if (/777|B77\d/.test(text)) return '777';
  if (/787|B78\d/.test(text)) return '787';
  if (/E19[05]|E29[05]/.test(text)) return 'e190';
  if (/C919/.test(text)) return 'c919';
  if (/ARJ21|C909/.test(text)) return 'arj21';
  return null;
}

export function trainArtSlug(model?: string | null): TrainArtSlug | null {
  if (!model) return null;
  const key = model.toUpperCase().replace(/[\s-]/g, '');
  if (key.startsWith('CR400AF')) return 'cr400af';
  if (key.startsWith('CR400BF')) return 'cr400bf';
  if (key.startsWith('CR300AF')) return 'cr300af';
  if (key.startsWith('CR300BF')) return 'cr300bf';
  if (key.startsWith('CRH380A') || key.startsWith('CRH380C')) return 'crh380a';
  if (key.startsWith('CRH380B')) return 'crh380b';
  if (key.startsWith('CRH380D')) return 'crh380d';
  if (key.startsWith('CRH3C')) return 'crh3c';
  if (key.startsWith('CRH1E')) return 'crh1e';
  if (key.startsWith('CRH1A') || key.startsWith('CRH1B')) return 'crh1a';
  if (key.startsWith('CRH2G')) return 'crh2g';
  if (key.startsWith('CRH2C')) return 'crh2c';
  if (/^CRH2[ABE]/.test(key)) return 'crh2a';
  if (/^CRH5[AG]/.test(key)) return 'crh5a';
  if (/^CRH6[AF]/.test(key)) return 'crh6a';
  if (key.startsWith('CR200J')) return 'cr200j';
  return null;
}
