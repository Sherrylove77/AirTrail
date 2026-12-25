/** 航司 Logo 图片地址（按 IATA 二字码，Aviasales 公开图库）；非法代码返回 null。 */
export function airlineLogoUrl(code?: string | null): string | null {
  if (!code) return null;
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{2}$/.test(c)) return null;
  return `https://pics.avs.io/200/200/${c}.png`;
}
