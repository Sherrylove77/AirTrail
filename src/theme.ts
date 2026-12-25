/**
 * 设计系统 —— 米白纸感浅色底 + 墨绿深色卡 + 赤金点缀，融合「旅行日志」的漫游感。
 * 参考 Flighty 的信息层级与精致度，加入 byAir / 漫游记 的暖色与足迹气质。
 */

export const colors = {
  /** 页面底色：米白纸感 */
  bg: '#F5F2EA',
  /** 深墨绿：按钮上的文字、MRZ 条、深色卡区域 */
  bgDeep: '#0C1F18',
  /** 卡片面 */
  surface: '#FFFFFF',
  /** 卡片面（次） */
  surfaceAlt: '#F1EDE3',
  /** 高亮面 */
  surfaceHi: '#E7E1D3',
  border: '#E1DAC9',
  borderSoft: '#ECE6D8',
  text: '#122019',
  textDim: '#5E6B62',
  textFaint: '#8B968C',
  /** 主强调：赤金 */
  accent: '#C08A2E',
  /** 珊瑚橙，渐变另一端 */
  accentCoral: '#D9714B',
  /** 暮紫 */
  accentViolet: '#7B6BD6',
  /** 松青 */
  accentTeal: '#1FA98F',
  ok: '#1E9E6A',
  warn: '#C98A00',
  bad: '#D64545',
  info: '#2F7FE0',
};

/** 渐变预设，用于头部、徽章与强调块 */
export const gradients = {
  /** 晨昏暖金 */
  dawn: ['#E8894E', '#D9607E'],
  /** 落日金橙（卡片顶部细条 / 进度条） */
  sunset: ['#E8B65A', '#D9743F'],
  /** 黄昏紫粉 */
  dusk: ['#5B4BC9', '#D96A88'],
  /** 极光青蓝 */
  aurora: ['#26B8A6', '#4C93E0'],
  /** 深墨绿（首屏主卡 / 重点指标卡） */
  night: ['#17493A', '#0C2B22'],
  /** 金色徽章 */
  gold: ['#EFD79A', '#C9A227'],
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
  /** 大号航线码 / KPI 数字 */
  hero: { fontSize: 44, fontWeight: '800' as const, letterSpacing: 0.5 },
  code: { fontSize: 40, fontWeight: '800' as const, letterSpacing: 1 },
  kpi: { fontSize: 26, fontWeight: '800' as const },
  title: { fontSize: 20, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  label: { fontSize: 13, fontWeight: '600' as const },
  small: { fontSize: 12, fontWeight: '500' as const },
};

/** 卡片统一阴影（iOS 用 shadow，Android 用 elevation） */
export const shadow = {
  card: {
    shadowColor: '#7A6A4A',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
} as const;
