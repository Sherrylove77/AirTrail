/**
 * 足迹页组件顺序：用户可上下移动交换，顺序存 Settings 随加密备份。
 * 默认飞行卡第一、铁路卡紧随其下（2026-12-26 Emma 要求）。
 */

export const FOOTPRINT_SECTIONS = [
  'flights',
  'rail',
  'tickets',
  'distribution',
  'aircraft',
  'ranking',
  'longest',
  'recent',
] as const;

export type FootprintSectionId = (typeof FOOTPRINT_SECTIONS)[number];

export const FOOTPRINT_SECTION_LABEL: Record<FootprintSectionId, string> = {
  flights: '飞行足迹卡',
  rail: '铁路足迹卡',
  tickets: '票根册',
  distribution: '占比分布',
  aircraft: '机型占比',
  ranking: '排行榜',
  longest: '最远的一段',
  recent: '最近飞行',
};

export const DEFAULT_FOOTPRINT_ORDER: FootprintSectionId[] = [...FOOTPRINT_SECTIONS];

/** 规范化任意来源的顺序：去重、丢未知 id、缺失的按默认顺序补到末尾 */
export function normalizeFootprintOrder(raw: unknown): FootprintSectionId[] {
  const known = new Set<string>(FOOTPRINT_SECTIONS);
  const seen = new Set<string>();
  const order: FootprintSectionId[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && known.has(item) && !seen.has(item)) {
        seen.add(item);
        order.push(item as FootprintSectionId);
      }
    }
  }
  for (const id of DEFAULT_FOOTPRINT_ORDER) {
    if (!seen.has(id)) order.push(id);
  }
  return order;
}

/**
 * 各模式下足迹页显示的组件：飞行模式看飞行卡与飞行统计，
 * 铁路模式看铁路出发牌卡；票根册两模式都保留。
 */
export const FOOTPRINT_MODE_SECTIONS: Record<'flight' | 'rail', FootprintSectionId[]> = {
  flight: ['flights', 'tickets', 'distribution', 'aircraft', 'ranking', 'longest', 'recent'],
  rail: ['rail', 'tickets'],
};

/** 当前模式可见组件（按用户保存的全局顺序过滤） */
export function visibleFootprintSections(
  order: FootprintSectionId[],
  mode: 'flight' | 'rail',
): FootprintSectionId[] {
  const allowed = new Set(FOOTPRINT_MODE_SECTIONS[mode]);
  return order.filter((id) => allowed.has(id));
}

/**
 * 在当前模式内上/下移动：与可见列表中的相邻组件交换在全局顺序中的位置，
 * 另一模式的组件位置不受影响。
 */
export function moveVisibleFootprintSection(
  order: FootprintSectionId[],
  mode: 'flight' | 'rail',
  id: FootprintSectionId,
  direction: 'up' | 'down',
): FootprintSectionId[] {
  const visible = visibleFootprintSections(order, mode);
  const index = visible.indexOf(id);
  if (index < 0) return order;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= visible.length) return order;
  const other = visible[target];
  const next = [...order];
  const a = next.indexOf(id);
  const b = next.indexOf(other);
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/** 把某组件上/下移动一位（与相邻组件交换）；到头则原样返回 */
export function moveFootprintSection(
  order: FootprintSectionId[],
  id: FootprintSectionId,
  direction: 'up' | 'down',
): FootprintSectionId[] {
  const index = order.indexOf(id);
  if (index < 0) return order;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= order.length) return order;
  const next = [...order];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
