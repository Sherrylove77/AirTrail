import { describe, expect, it } from 'vitest';
import { kpiValueFontSize } from './kpiLayout';

describe('kpiValueFontSize', () => {
  it('短数字保持大字号，长里程逐级缩小', () => {
    expect(kpiValueFontSize('6')).toBe(22);
    expect(kpiValueFontSize('3,088')).toBeLessThan(22);
    expect(kpiValueFontSize('123,456')).toBeLessThan(kpiValueFontSize('3,088'));
    expect(kpiValueFontSize('123,456')).toBe(15);
  });
  it('超长值有下限不无限缩小', () => {
    expect(kpiValueFontSize('1,234,567,890')).toBeGreaterThanOrEqual(12);
  });
});
