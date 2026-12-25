import type { PassportDoc, VisaDoc } from '../types';
import { allCountryCodes, countryName } from './airports';

export interface ComplianceIssue {
  level: 'error' | 'warning';
  field: string;
  message: string;
}

const DAY = 86400000;

function parseDate(value?: string): number | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  if (d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
  return ms;
}

function checkCountry(country: string, issues: ComplianceIssue[]): void {
  if (!country) {
    issues.push({ level: 'error', field: 'country', message: '未选择国家 / 地区' });
  } else if (!allCountryCodes().includes(country.toUpperCase())) {
    issues.push({
      level: 'error',
      field: 'country',
      message: `国家 / 地区代码「${country}」不在标准列表中，请重新选择`,
    });
  }
}

function checkNumber(number: string | undefined, label: string, issues: ComplianceIssue[]): void {
  if (!number?.trim()) {
    issues.push({ level: 'warning', field: 'number', message: `未填写${label}，信息不完整` });
    return;
  }
  const cleaned = number.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z0-9]{5,20}$/.test(cleaned)) {
    issues.push({
      level: 'error',
      field: 'number',
      message: `${label}格式不合规：应为 5–20 位字母或数字`,
    });
  }
}

function checkExpiry(
  value: string | undefined,
  label: string,
  now: number,
  issues: ComplianceIssue[],
): void {
  if (!value?.trim()) {
    issues.push({ level: 'warning', field: 'expiry', message: `未填写${label}，无法判断是否过期` });
    return;
  }
  const ms = parseDate(value);
  if (ms == null) {
    issues.push({ level: 'error', field: 'expiry', message: `${label}不是有效日期` });
    return;
  }
  const days = Math.floor((ms - now) / DAY);
  if (days < 0) {
    issues.push({ level: 'warning', field: 'expiry', message: `已过期 ${-days} 天，请及时换发` });
  } else if (days <= 180) {
    issues.push({
      level: 'warning',
      field: 'expiry',
      message: `${label}不足 6 个月（剩 ${days} 天），多国入境要求护照有效期 6 个月以上`,
    });
  }
}

/** 护照/证件合规筛查：error 阻止保存，warning 提示但可保存。 */
export function checkPassport(
  doc: Omit<PassportDoc, 'id' | 'createdAt'>,
  now: number = Date.now(),
): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  checkCountry(doc.country, issues);
  if (doc.kind !== 'passport' && doc.kind !== 'id') {
    issues.push({ level: 'error', field: 'kind', message: '证件类型不合规' });
  }
  checkNumber(doc.number, doc.kind === 'id' ? '证件号' : '护照号', issues);
  if (doc.holderName && !/^[\p{L}][\p{L}\s.'-]*$/u.test(doc.holderName.trim())) {
    issues.push({ level: 'warning', field: 'holderName', message: '持照人姓名含异常字符，请核对' });
  }
  checkExpiry(doc.validUntil, '有效期', now, issues);
  return issues;
}

/** 签证合规筛查：error 阻止保存，warning 提示但可保存。 */
export function checkVisa(
  doc: Omit<VisaDoc, 'id' | 'createdAt'>,
  now: number = Date.now(),
): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  checkCountry(doc.country, issues);
  if (!doc.category?.trim()) {
    issues.push({ level: 'warning', field: 'category', message: '未选择签证类别' });
  }
  if (doc.entries && !['SINGLE', 'DOUBLE', 'MULTIPLE'].includes(doc.entries)) {
    issues.push({ level: 'error', field: 'entries', message: '入境次数不合规' });
  }
  checkNumber(doc.number, '签证号', issues);
  const issueMs = parseDate(doc.issueDate);
  if (doc.issueDate?.trim() && issueMs == null) {
    issues.push({ level: 'error', field: 'issueDate', message: '签发日期不是有效日期' });
  }
  if (issueMs != null && issueMs > now + DAY) {
    issues.push({ level: 'warning', field: 'issueDate', message: '签发日期在未来，请核对' });
  }
  const expiryMs = parseDate(doc.expiryDate);
  if (issueMs != null && expiryMs != null && expiryMs < issueMs) {
    issues.push({ level: 'error', field: 'expiry', message: '有效期早于签发日期，日期不合规' });
  } else {
    checkExpiry(doc.expiryDate, '签证有效期', now, issues);
  }
  return issues;
}

/** 卡片上的简短状态提示（取最严重的一条 warning/error）。 */
export function docStatusHint(issues: ComplianceIssue[]): string | null {
  const first = issues.find((i) => i.level === 'error') ?? issues[0];
  return first ? first.message : null;
}

export { countryName };
