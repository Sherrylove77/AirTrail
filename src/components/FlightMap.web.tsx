import { createElement, useMemo } from 'react';
import { colors } from '../theme';
import { buildMapHtml, type MapFlight } from './mapHtml';

export function FlightMap({ flights, height }: { flights: MapFlight[]; height: number }) {
  const html = useMemo(() => buildMapHtml(flights), [flights]);
  return createElement('iframe', {
    title: 'flight-map',
    srcDoc: html,
    style: {
      width: '100%',
      height,
      border: `1px solid ${colors.border}`,
      borderRadius: 14,
      background: colors.bg,
      display: 'block',
    },
  });
}
