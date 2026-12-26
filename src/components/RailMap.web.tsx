import { createElement, useMemo } from 'react';
import { colors } from '../theme';
import { buildRailHtml, type RailMapHtmlData } from './mapHtml';

/** 铁路网络地图（web 版 iframe，与 native 同一 HTML） */
export function RailMap({
  data,
  height,
  dark = false,
  borderless = false,
}: {
  data: RailMapHtmlData;
  height: number;
  dark?: boolean;
  borderless?: boolean;
}) {
  const html = useMemo(() => buildRailHtml(data, dark), [data, dark]);
  return createElement('iframe', {
    title: 'rail-map',
    srcDoc: html,
    style: {
      width: '100%',
      height,
      border: borderless ? 'none' : `1px solid ${colors.gold}`,
      borderRadius: borderless ? 0 : 14,
      background: dark ? colors.primary : colors.paper,
      display: 'block',
    },
  });
}
