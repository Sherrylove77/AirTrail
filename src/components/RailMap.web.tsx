import { createElement, useMemo } from 'react';
import { colors } from '../theme';
import { buildRailHtml, type RailMapHtmlData } from './mapHtml';

/** 铁路足迹卡内嵌地图（web 版 iframe，与 native 同一 HTML） */
export function RailMap({ data, height }: { data: RailMapHtmlData; height: number }) {
  const html = useMemo(() => buildRailHtml(data), [data]);
  return createElement('iframe', {
    title: 'rail-map',
    srcDoc: html,
    style: {
      width: '100%',
      height,
      border: `1px solid ${colors.gold}`,
      borderRadius: 14,
      background: colors.paper,
      display: 'block',
    },
  });
}
