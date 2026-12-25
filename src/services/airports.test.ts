import { describe, expect, it } from 'vitest';
import AIRPORTS from '../data/airports.json';
import { airlineLogoUrl } from './airlines';
import { countryName, flagEmoji, getAirport } from './airports';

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
