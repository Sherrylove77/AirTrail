/** 航司图标地址（按 IATA 二字码，仅图标不含文字）；非法代码返回 null。 */
export function airlineLogoUrl(code?: string | null): string | null {
  if (!code) return null;
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{2}$/.test(c)) return null;
  return `https://www.gstatic.com/flights/airline_logos/70px/${c}.png`;
}
