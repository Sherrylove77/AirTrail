import { describe, expect, it } from 'vitest';
import { checkPassport, checkVisa } from './docCompliance';

const NOW = Date.UTC(2026, 11, 25);

describe('checkPassport', () => {
  it('passes a compliant passport', () => {
    expect(
      checkPassport(
        { country: 'CN', kind: 'passport', number: 'E12345678', validUntil: '2036-12-19' },
        NOW,
      ),
    ).toEqual([]);
  });

  it('flags bad country, bad number and expiry within 6 months', () => {
    const issues = checkPassport(
      { country: 'XX', kind: 'passport', number: 'E1!', validUntil: '2027-03-01' },
      NOW,
    );
    expect(issues.filter((i) => i.level === 'error')).toHaveLength(2);
    expect(issues.some((i) => i.message.includes('6 个月'))).toBe(true);
  });

  it('warns on expired and missing fields', () => {
    const issues = checkPassport({ country: 'CN', kind: 'passport', validUntil: '2025-01-01' }, NOW);
    expect(issues.some((i) => i.message.includes('已过期'))).toBe(true);
    expect(issues.some((i) => i.message.includes('未填写护照号'))).toBe(true);
  });
});

describe('checkVisa', () => {
  it('flags expiry before issue date as error', () => {
    const issues = checkVisa(
      {
        country: 'US',
        kind: 'visa',
        category: '旅游',
        entries: 'MULTIPLE',
        number: '202691F15671',
        issueDate: '2026-12-19',
        expiryDate: '2026-01-01',
      },
      NOW,
    );
    expect(issues).toContainEqual(
      expect.objectContaining({ level: 'error', message: expect.stringContaining('早于签发日期') }),
    );
  });

  it('passes a compliant visa', () => {
    expect(
      checkVisa(
        {
          country: 'JP',
          kind: 'visa',
          category: '旅游',
          entries: 'SINGLE',
          number: 'AB1234567',
          issueDate: '2026-12-01',
          expiryDate: '2027-12-01',
        },
        NOW,
      ),
    ).toEqual([]);
  });
});
