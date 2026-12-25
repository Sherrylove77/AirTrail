import { StyleSheet, Text, View } from 'react-native';
import { InfoRow } from '../Section';
import { airportTitle, countryName } from '../../services/airports';
import { formatClock } from '../../services/time';
import { weatherText } from '../../services/weather';
import { colors, radius } from '../../theme';
import type { FlightEnd, WeatherNow } from '../../types';

export function BpCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.bpCell}>
      <Text style={styles.bpCellLabel}>{label}</Text>
      <Text style={styles.bpCellValue} numberOfLines={1}>
        {value || '—'}
      </Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function AirportBlock({
  end,
  weather,
  now,
  arrival,
}: {
  end: FlightEnd;
  weather: WeatherNow | null;
  now: number;
  arrival?: boolean;
}) {
  const place = [end.city, countryName(end.country)].filter(Boolean).join(' · ');
  return (
    <>
      <InfoRow label="机场" value={airportTitle(end)} />
      {place ? <InfoRow label="城市" value={place} /> : null}
      {end.timezone ? <InfoRow label="当地时间" value={formatClock(now, end.timezone)} /> : null}
      <InfoRow label="航站楼" value={end.terminal ?? '待公布'} />
      <InfoRow label="登机口" value={end.gate ?? '待公布'} />
      {arrival ? <InfoRow label="行李转盘" value={end.baggage ?? '待公布'} /> : null}
      <InfoRow
        label="天气"
        value={
          weather
            ? `${Math.round(weather.tempC)}°C · ${weatherText(weather.code)} · 风 ${Math.round(weather.windKmh)} km/h`
            : '暂无'
        }
      />
      {end.lat != null && end.lng != null ? (
        <InfoRow label="坐标" value={`${end.lat.toFixed(3)}, ${end.lng.toFixed(3)}`} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  stat: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statValue: { color: colors.text, fontSize: 14, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: 11, marginTop: 3 },
  bpCell: { flex: 1, minWidth: 0 },
  bpCellLabel: { color: colors.textFaint, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  bpCellValue: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 3 },
});
