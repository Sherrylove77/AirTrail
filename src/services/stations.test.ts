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
