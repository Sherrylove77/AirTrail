import { describe, expect, it } from 'vitest';
import { aircraftModelName, normalizeRegistration } from './aircraft';

describe('aircraftModelName', () => {
  it('ICAO 代码转机型名', () => {
    expect(aircraftModelName('A21N')).toBe('Airbus A321neo');
    expect(aircraftModelName('b738')).toBe('Boeing 737-800');
    expect(aircraftModelName('C919')).toBe('COMAC C919');
  });

  it('IATA 代码也能转', () => {
    expect(aircraftModelName('32Q')).toBe('Airbus A321neo');
    expect(aircraftModelName('7M8')).toBe('Boeing 737 MAX 8');
  });

  it('未知代码原样返回，空值返回 null', () => {
    expect(aircraftModelName('XXXX')).toBe('XXXX');
    expect(aircraftModelName('')).toBeNull();
    expect(aircraftModelName(null)).toBeNull();
    expect(aircraftModelName(undefined)).toBeNull();
  });
});

describe('normalizeRegistration', () => {
  it('去空格转大写', () => {
    expect(normalizeRegistration(' b-8632 ')).toBe('B-8632');
    expect(normalizeRegistration('N12345')).toBe('N12345');
  });

  it('非法输入返回 null', () => {
    expect(normalizeRegistration('')).toBeNull();
    expect(normalizeRegistration('!!')).toBeNull();
    expect(normalizeRegistration(null)).toBeNull();
  });
});
