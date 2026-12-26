import { describe, expect, it } from 'vitest';
import { STATION_COUNT, searchStations } from './stations';

describe('searchStations', () => {
  it('数据集规模为全国客运站量级', () => {
    expect(STATION_COUNT).toBeGreaterThan(3000);
  });

  it('站名精确与前缀匹配', () => {
    expect(searchStations('上海虹桥')[0]).toMatchObject({
      name: '上海虹桥',
      telecode: 'AOH',
      city: '上海',
    });
    const beijing = searchStations('北京').map((s) => s.name);
    expect(beijing[0]).toBe('北京');
    expect(beijing).toContain('北京南');
    expect(beijing).toContain('北京西');
  });

  it('拼音全拼前缀匹配', () => {
    expect(searchStations('shanghaihongqiao')[0].name).toBe('上海虹桥');
    expect(searchStations('hangzhou').map((s) => s.name)).toContain('杭州东');
  });

  it('拼音首字母匹配', () => {
    expect(searchStations('shhq')[0].name).toBe('上海虹桥');
    expect(searchStations('bjn').map((s) => s.name)).toContain('北京南');
  });

  it('城市模糊匹配', () => {
    const results = searchStations('杭州');
    expect(results.map((s) => s.name)).toContain('杭州东');
    expect(results.every((s) => s.name.includes('杭州') || s.city === '杭州')).toBe(true);
  });

  it('常用站加权靠前，空查询返回常用站', () => {
    const results = searchStations('上', { frequentNames: ['上海南'] });
    expect(results[0].name).toBe('上海南');
    expect(searchStations('', { frequentNames: ['杭州东', '上海虹桥'] }).map((s) => s.name))
      .toEqual(['杭州东', '上海虹桥']);
    expect(searchStations('')).toEqual([]);
  });

  it('查不到返回空（保留手动输入兜底）', () => {
    expect(searchStations('不存在的车站xyz')).toEqual([]);
  });
});

import { STATION_COORD_COUNT, stationCoord } from './stations';

describe('stationCoord', () => {
  it('坐标覆盖全国客运站八成以上', () => {
    expect(STATION_COORD_COUNT).toBeGreaterThan(2900);
    expect(STATION_COORD_COUNT / STATION_COUNT).toBeGreaterThan(0.85);
  });

  it('主要车站坐标落在合理范围', () => {
    const sh = stationCoord('上海虹桥');
    expect(sh).toMatchObject({ name: '上海虹桥' });
    expect(sh!.lat).toBeGreaterThan(30.5);
    expect(sh!.lat).toBeLessThan(32);
    expect(sh!.lng).toBeGreaterThan(120.5);
    expect(sh!.lng).toBeLessThan(122.5);
    expect(stationCoord('北京南')!.lat).toBeGreaterThan(39);
    expect(stationCoord('成都')).not.toBeNull();
    expect(stationCoord('重庆')).not.toBeNull();
  });

  it('带「站」尾缀与空白也能匹配', () => {
    expect(stationCoord('上海虹桥站')?.name).toBe('上海虹桥');
    expect(stationCoord(' 杭州东 ')?.name).toBe('杭州东');
  });

  it('查不到返回 null 不报错', () => {
    expect(stationCoord('不存在的车站xyz')).toBeNull();
    expect(stationCoord('')).toBeNull();
  });
});
