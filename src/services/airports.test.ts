import { describe, expect, it } from 'vitest';
import AIRPORTS from '../data/airports.json';
import { airlineLogoUrl } from './airlines';
import { airportZhName, countryName, flagEmoji, getAirport, searchAirports } from './airports';

describe('flagEmoji', () => {
  it('converts ISO2 codes to flag emoji', () => {
    expect(flagEmoji('CN')).toBe('🇨🇳');
    expect(flagEmoji('us')).toBe('🇺🇸');
    expect(flagEmoji('HK')).toBe('🇭🇰');
  });

  it('falls back to white flag for invalid codes', () => {
    expect(flagEmoji(null)).toBe('🏳️');
    expect(flagEmoji('')).toBe('🏳️');
    expect(flagEmoji('CHN')).toBe('🏳️');
    expect(flagEmoji('C1')).toBe('🏳️');
  });
});

describe('airport country data', () => {
  it('every airport country code produces a flag and a Chinese name', () => {
    const rows = Object.values(AIRPORTS as Record<string, unknown[]>);
    const codes = new Set(rows.map((r) => r[2] as string));
    expect(codes.size).toBeGreaterThan(200);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(flagEmoji(code)).not.toBe('🏳️');
      expect(countryName(code)).not.toBe('');
      expect(countryName(code)).not.toBe(code);
    }
  });

  it('getAirport returns country for known airports', () => {
    expect(getAirport('PEK')?.country).toBe('CN');
    expect(getAirport('HKG')?.country).toBe('HK');
  });
});

describe('airlineLogoUrl', () => {
  it('builds logo URL from IATA code', () => {
    expect(airlineLogoUrl('CA')).toBe('https://www.gstatic.com/flights/airline_logos/70px/CA.png');
    expect(airlineLogoUrl('3u')).toBe('https://www.gstatic.com/flights/airline_logos/70px/3U.png');
  });

  it('returns null for invalid codes', () => {
    expect(airlineLogoUrl(null)).toBeNull();
    expect(airlineLogoUrl('CCA')).toBeNull();
    expect(airlineLogoUrl('C-')).toBeNull();
  });
});

describe('searchAirports', () => {
  it('三字码精确匹配排第一', () => {
    const results = searchAirports('HKG');
    expect(results[0].airport.iata).toBe('HKG');
    expect(results[0].zh).toContain('香港');
  });

  it('三字码前缀匹配', () => {
    const codes = searchAirports('HK').map((r) => r.airport.iata);
    expect(codes).toContain('HKG');
  });

  it('中文城市/机场名模糊查询', () => {
    expect(searchAirports('香港')[0].airport.iata).toBe('HKG');
    expect(searchAirports('虹桥')[0].airport.iata).toBe('SHA');
    const beijing = searchAirports('北京').map((r) => r.airport.iata);
    expect(beijing).toContain('PEK');
    expect(beijing).toContain('PKX');
  });

  it('英文城市/名称模糊查询（不分大小写）', () => {
    expect(searchAirports('hong kong')[0].airport.iata).toBe('HKG');
    expect(searchAirports('tokyo').map((r) => r.airport.iata)).toContain('HND');
  });

  it('常用机场加权靠前，空查询返回常用机场', () => {
    const results = searchAirports('上海', { frequentCodes: ['PVG'] });
    expect(results[0].airport.iata).toBe('PVG');
    expect(searchAirports('', { frequentCodes: ['HKG', 'PEK'] }).map((r) => r.airport.iata))
      .toEqual(['HKG', 'PEK']);
    expect(searchAirports('')).toEqual([]);
  });

  it('中文别名代码都存在于机场库', () => {
    expect(airportZhName('PEK')).toBe('北京首都');
    expect(airportZhName('XXX')).toBeUndefined();
  });
});
