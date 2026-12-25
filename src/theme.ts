/**
 * 设计系统 —— AirTrail 品牌视觉：深绿 #0E3B2E / 鎏金 #C9A45C / 米纸 #F5EFE3 / 云青 #7FA8A0。
 * 旅行手账气质：米纸底、深绿墨字、金色只点缀（小号文字用加深金保对比度）。
 */

export const colors = {
  /** 页面底色：米纸 */
  bg: '#F5EFE3',
  paper: '#F5EFE3',
  /** 品牌主色：深绿 */
  primary: '#0E3B2E',
  /** 深绿（深色卡 / MRZ 条） */
  bgDeep: '#0E3B2E',
  /** 鎏金：只做点缀、描边与大字，不做小号正文 */
  gold: '#C9A45C',
  /** 云青：辅助色 */
  cloud: '#7FA8A0',
  /** 卡片面：暖白 */
  surface: '#FFFDF7',
  surfaceAlt: '#EFE7D6',
  surfaceHi: '#E7DCC4',
  border: '#DDD2B8',
  borderSoft: '#E9E0CB',
  /** 正文：深绿墨色 */
  text: '#102E24',
  textDim: '#55665C',
  textFaint: '#7E8B80',
  /** 交互强调：加深金（小号粗体文字可读）；纯点缀用 gold */
  accent: '#9C752F',
  /** 印章陶土（收敛原珊瑚） */
  accentCoral: '#B4653F',
  /** 深绿变体（收敛原暮紫） */
  accentViolet: '#2E5E4E',
  /** 云青加深（收敛原松青，文字可读） */
  accentTeal: '#4E7D74',
  ok: '#2F7D5B',
  warn: '#A8741A',
  bad: '#B84A3A',
  info: '#4E7D74',
};

/** 渐变预设：全部收敛到深绿 / 鎏金 / 云青 */
export const gradients = {
  dawn: ['#C9A45C', '#7FA8A0'],
  sunset: ['#E3C98A', '#C9A45C'],
  dusk: ['#2E5E4E', '#7FA8A0'],
  aurora: ['#7FA8A0', '#0E3B2E'],
  night: ['#14503D', '#0E3B2E'],
  gold: ['#EFD79A', '#C9A45C'],
} as const;

export type GradientName = keyof typeof gradients;

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'dim' | 'accent';

export function toneColor(tone: Tone): string {
  switch (tone) {
    case 'ok':
      return colors.ok;
    case 'warn':
      return colors.warn;
    case 'bad':
      return colors.bad;
    case 'info':
      return colors.info;
    case 'accent':
      return colors.accent;
    default:
      return colors.textDim;
  }
}

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

export const font = {
  hero: { fontSize: 44, fontWeight: '800' as const, letterSpacing: 1 },
  code: { fontSize: 40, fontWeight: '800' as const, letterSpacing: 2 },
  kpi: { fontSize: 26, fontWeight: '800' as const, letterSpacing: 0.5 },
  title: { fontSize: 20, fontWeight: '700' as const, letterSpacing: 0.5 },
  body: { fontSize: 15, fontWeight: '500' as const },
  label: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.3 },
  small: { fontSize: 12, fontWeight: '500' as const },
};

/** 卡片统一阴影：克制暖影 */
export const shadow = {
  card: {
    shadowColor: '#7A6A4A',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
} as const;
