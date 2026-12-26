/**
 * 统计卡数字字号：按字符数阶梯缩小，配合 adjustsFontSizeToFit 与
 * maxFontSizeMultiplier，保证大字体下六位数里程（如 123,456）也不截断。
 */
export function kpiValueFontSize(value: string, base = 22): number {
  const len = value.length;
  if (len <= 2) return base;
  if (len === 3) return base - 1;
  if (len === 4) return base - 2;
  if (len === 5) return base - 4;
  if (len === 6) return base - 5;
  if (len === 7) return base - 7;
  return Math.max(12, base - 9);
}
