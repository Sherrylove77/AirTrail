import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chips, EmptyState, Section } from '../../components/Section';
import { FlagRow, MrzStrip } from '../../components/TravelDocs';
import { countryName, flagEmoji, getAirport } from '../../services/airports';
import { completedTrips, computeFootprint, flightKm, routeStats } from '../../services/stats';
import { formatDuration } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';

type YearFilter = 'all' | number;

const STAMP_COLORS = ['#B3543F', '#2E6E8E', '#5B7A3A', '#7A4E8E', '#A67C2E', '#3A7A74'];

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function mrzHolder(name: string): string {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .replace(/ +/g, '<');
  return cleaned || 'AIRTRAIL';
}

/** 旅行护照：按年或全部汇总飞行记录，印章式展示每段已完成航班。 */
export default function TravelPassportScreen() {
  const router = useRouter();
  const { trips, now, settings } = useApp();
  const [year, setYear] = useState<YearFilter>('all');

  const done = useMemo(() => completedTrips(trips, now), [trips, now]);
  const years = useMemo(
    () => [...new Set(done.map((t) => Number(t.date.slice(0, 4))))].sort((a, b) => b - a),
    [done],
  );
  const scoped = useMemo(
    () => (year === 'all' ? done : done.filter((t) => Number(t.date.slice(0, 4)) === year)),
    [done, year],
  );
  const fp = useMemo(() => computeFootprint(scoped, now), [scoped, now]);
  const topRoute = useMemo(() => routeStats(scoped)[0], [scoped]);
  const longest = useMemo(
    () =>
      scoped
        .map((trip) => ({ trip, km: flightKm(trip) ?? 0 }))
        .sort((a, b) => b.km - a.km)[0],
    [scoped],
  );

  const yearOptions = [
    { label: '全部', value: 'all' as YearFilter },
    ...years.map((y) => ({ label: `${y} 年`, value: y as YearFilter })),
  ];
  const title = year === 'all' ? '全部航行总结' : `${year} 年度总结`;
  const earthLaps = fp.totalKm / 40075;
  const mrzLines = useMemo(() => {
    const span = year === 'all' ? 'ALLTIME' : `${year}`;
    const line1 = `${span}<${mrzHolder(settings.travelerName)}<<TRAVEL<PASSPORT`;
    const line2 = `${fp.completedCount}FLIGHTS<<<${fp.totalKm}KM<<<${fp.countryCount}COUNTRIES`;
    return [line1.padEnd(46, '<').slice(0, 46), line2.padEnd(46, '<').slice(0, 46)];
  }, [year, settings.travelerName, fp.completedCount, fp.totalKm, fp.countryCount]);

  if (done.length === 0) {
    return (
      <View style={styles.safe}>
        <EmptyState title="旅行护照还是空的" subtitle="完成第一段航班后，这里会盖上你的第一枚印章" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Chips options={yearOptions} value={year} onChange={setYear} />

      <View style={styles.cover}>
        <View style={styles.coverHead}>
          <View>
            <Text style={styles.coverEyebrow}>AIRTRAIL · TRAVEL PASSPORT</Text>
            <Text style={styles.coverTitle}>旅行护照</Text>
            <Text style={styles.coverSub}>
              {(settings.travelerName || 'AIRTRAIL').toUpperCase()} · {title}
            </Text>
          </View>
          <View style={styles.seal}>
            <Ionicons name="airplane" size={20} color={colors.accent} />
          </View>
        </View>
        <FlagRow countries={fp.countries.map((c) => c.code)} itemStyle={styles.flagOnDark} />
        <View style={styles.divider} />
        <View style={styles.kpiRow}>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{fp.completedCount}</Text>
            <Text style={styles.kpiLabel}>FLIGHTS 航班段</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{fmt(fp.totalKm)}</Text>
            <Text style={styles.kpiLabel}>DISTANCE 里程 km</Text>
          </View>
        </View>
        <View style={styles.kpiRow}>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{Math.round(fp.totalMinutes / 60)}h</Text>
            <Text style={styles.kpiLabel}>IN THE AIR 空中时长</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{fp.airportCount}</Text>
            <Text style={styles.kpiLabel}>AIRPORTS 机场</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{fp.countryCount}</Text>
            <Text style={styles.kpiLabel}>COUNTRIES 国家/地区</Text>
          </View>
        </View>
        <Text style={styles.coverNote}>
          {earthLaps >= 1
            ? `相当于绕地球 ${earthLaps.toFixed(1)} 圈`
            : `相当于绕地球 ${(earthLaps * 100).toFixed(0)}% 的距离`}
          {fp.airlines[0] ? ` · 最常飞 ${fp.airlines[0].name}` : ''}
        </Text>
        <MrzStrip lines={mrzLines} />
      </View>

      <Section title="年度亮点" accent={colors.accent}>
        {longest && longest.km > 0 ? (
          <Text style={styles.highlight}>
            最远一段：{longest.trip.flight?.dep.iata} → {longest.trip.flight?.arr.iata}，
            {fmt(longest.km)} km（{longest.trip.date}）
          </Text>
        ) : null}
        {topRoute ? (
          <Text style={styles.highlight}>
            最常飞航线：{topRoute.from} → {topRoute.to}，共 {topRoute.count} 段
          </Text>
        ) : null}
        {fp.aircraftTypes[0] ? (
          <Text style={styles.highlight}>
            最常坐机型：{fp.aircraftTypes[0].name}，{fp.aircraftTypes[0].count} 段
          </Text>
        ) : null}
        <Text style={styles.highlight}>
          到访国家/地区：{fp.countries.map((c) => `${flagEmoji(c.code)} ${countryName(c.code)}`).join('、') || '—'}
        </Text>
      </Section>

      <Section title={`飞行印章（${scoped.length}）`} accent={colors.accentTeal}>
        <View style={styles.stampGrid}>
          {scoped.map((trip, i) => {
            const f = trip.flight;
            if (!f) return null;
            const color = STAMP_COLORS[i % STAMP_COLORS.length];
            const arrCountry = getAirport(f.arr.iata)?.country;
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/flight/${trip.id}`)}
                style={[styles.stamp, { borderColor: color, transform: [{ rotate: `${(i % 5) - 2}deg` }] }]}
              >
                <Text style={[styles.stampRoute, { color }]}>
                  {f.dep.iata} → {f.arr.iata}
                </Text>
                <Text style={[styles.stampMeta, { color }]}>
                  {trip.date} · {f.flightNumber ?? trip.flightIata}
                </Text>
                <Text style={[styles.stampMeta, { color }]}>
                  {arrCountry ? `${flagEmoji(arrCountry)} ` : ''}
                  {flightKm(trip) ? `${fmt(flightKm(trip) ?? 0)} km` : ''}
                  {f.durationMin ? ` · ${formatDuration(f.durationMin)}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.hint}>点任意印章查看该航班详情</Text>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', padding: 16, gap: 16, paddingBottom: 32 },
  cover: {
    backgroundColor: '#0E3327',
    borderRadius: radius.lg,
    padding: 18,
    gap: 12,
    ...shadow,
  },
  coverHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  coverEyebrow: { color: colors.accent, fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  coverTitle: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', marginTop: 4 },
  coverSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 4 },
  seal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagOnDark: { backgroundColor: 'rgba(255,255,255,0.12)' },
  divider: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)', borderStyle: 'dashed' },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpi: { flex: 1 },
  kpiValue: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  kpiLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 11, marginTop: 2 },
  coverNote: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  highlight: { color: colors.text, fontSize: 14, lineHeight: 21, marginBottom: 6 },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stamp: {
    borderWidth: 2,
    borderRadius: radius.md,
    borderStyle: 'dashed',
    paddingVertical: 10,
    paddingHorizontal: 12,
    minWidth: 148,
    flexGrow: 1,
    backgroundColor: colors.surface,
  },
  stampRoute: { fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  stampMeta: { fontSize: 12, marginTop: 3, fontWeight: '600' },
  hint: { color: colors.textDim, fontSize: 12, marginTop: 10 },
});
