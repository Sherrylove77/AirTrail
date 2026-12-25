import { createElement, useMemo } from 'react';
import { colors } from '../theme';
import { buildFootprintHtml, type FootprintData } from './mapHtml';

export function FootprintMap({
  data,
  height,
  rounded = true,
  bordered = true,
}: {
  data: FootprintData;
  height: number;
  /** false 时去掉圆角，用于嵌进卡片的边缘 */
  rounded?: boolean;
  bordered?: boolean;
}) {
  const html = useMemo(() => buildFootprintHtml(data), [data]);
  return createElement('iframe', {
    title: 'footprint-map',
    srcDoc: html,
    style: {
      width: '100%',
      height,
      border: bordered ? `1px solid ${colors.border}` : 'none',
      borderRadius: rounded ? 18 : 0,
      background: colors.bg,
      display: 'block',
    },
  });
}
