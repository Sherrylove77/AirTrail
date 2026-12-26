import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FOOTPRINT_ORDER,
  moveFootprintSection,
  normalizeFootprintOrder,
} from './footprintOrder';

describe('normalizeFootprintOrder', () => {
  it('默认铁路卡紧跟飞行卡之下', () => {
    expect(DEFAULT_FOOTPRINT_ORDER[0]).toBe('flights');
    expect(DEFAULT_FOOTPRINT_ORDER[1]).toBe('rail');
    expect(normalizeFootprintOrder(undefined)).toEqual(DEFAULT_FOOTPRINT_ORDER);
    expect(normalizeFootprintOrder('nope')).toEqual(DEFAULT_FOOTPRINT_ORDER);
  });

  it('保留用户顺序，去重丢未知，缺失补末尾', () => {
    const order = normalizeFootprintOrder(['rail', 'flights', 'rail', 'unknown', 'tickets']);
    expect(order.slice(0, 3)).toEqual(['rail', 'flights', 'tickets']);
    expect(order).toHaveLength(DEFAULT_FOOTPRINT_ORDER.length);
    expect(new Set(order).size).toBe(order.length);
  });
});

describe('moveFootprintSection', () => {
  it('上下移动与相邻交换', () => {
    const down = moveFootprintSection(DEFAULT_FOOTPRINT_ORDER, 'flights', 'down');
    expect(down.slice(0, 2)).toEqual(['rail', 'flights']);
    const up = moveFootprintSection(down, 'flights', 'up');
    expect(up).toEqual(DEFAULT_FOOTPRINT_ORDER);
  });

  it('到头不动', () => {
    expect(moveFootprintSection(DEFAULT_FOOTPRINT_ORDER, 'flights', 'up')).toEqual(
      DEFAULT_FOOTPRINT_ORDER,
    );
    const last = DEFAULT_FOOTPRINT_ORDER[DEFAULT_FOOTPRINT_ORDER.length - 1];
    expect(moveFootprintSection(DEFAULT_FOOTPRINT_ORDER, last, 'down')).toEqual(
      DEFAULT_FOOTPRINT_ORDER,
    );
  });
});
