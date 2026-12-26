import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FOOTPRINT_ORDER,
  moveFootprintSection,
  moveVisibleFootprintSection,
  normalizeFootprintOrder,
  visibleFootprintSections,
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

describe('visibleFootprintSections / moveVisibleFootprintSection', () => {
  it('飞行模式不含铁路卡，铁路模式只含铁路卡与票根册', () => {
    expect(visibleFootprintSections(DEFAULT_FOOTPRINT_ORDER, 'flight')).not.toContain('rail');
    expect(visibleFootprintSections(DEFAULT_FOOTPRINT_ORDER, 'flight')).toContain('tickets');
    expect(visibleFootprintSections(DEFAULT_FOOTPRINT_ORDER, 'rail')).toEqual(['rail', 'tickets']);
  });

  it('模式内移动只交换可见相邻组件，不动另一模式位置', () => {
    const moved = moveVisibleFootprintSection(DEFAULT_FOOTPRINT_ORDER, 'rail', 'tickets', 'up');
    expect(visibleFootprintSections(moved, 'rail')).toEqual(['tickets', 'rail']);
    // 飞行卡仍在最前
    expect(moved[0]).toBe('flights');
    const back = moveVisibleFootprintSection(moved, 'rail', 'tickets', 'down');
    expect(back).toEqual(DEFAULT_FOOTPRINT_ORDER);
  });

  it('可见列表到头不动', () => {
    expect(
      moveVisibleFootprintSection(DEFAULT_FOOTPRINT_ORDER, 'rail', 'rail', 'up'),
    ).toEqual(DEFAULT_FOOTPRINT_ORDER);
  });
});
