import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gradient } from '../../components/Gradient';
import { RankBar } from '../../components/Kpi';
import { EmptyState, Section } from '../../components/Section';
import { completedTrips, computeFootprint, flightKm, mileageByYear, routeStats } from '../../services/stats';
import { formatDateLabel, formatDuration } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';

const EARTH_CIRCUMFERENCE_KM = 40075;
const MOON_DISTANCE_KM = 384400;

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

/** 里程二级页：总里程、年度分布、常飞航线与每段里程排行。 */
export default function MileageScreen() {
  const router = useRouter();
  const { trips, now } = useApp();

  const fp = useMemo(() => computeFootprint(trips, now), [trips, now]);
  const years = useMemo(() => mileageByYear(trips), [trips]);
  const routes = useMemo(() => routeStats(trips).slice(0, 8), [trips]);
  const longestFlights = useMemo(
    () =>
      completedTrips(trips, now)
        .map((trip) => ({ trip, km: flightKm(trip) ?? 0 }))
        .filter((x) => x.km > 0)
        .sort((a, b) => b.km - a.km)
        .slice(0, 10),
    [trips, now],
  );

  const maxYearKm = years[0] ? Math.max(...years.map((y) => y.km)) : 1;
  const maxRouteCount = routes[0]?.count ?? 1;

  if (fp.flightCount === 0) {
    return (
      <View style={styles.safe}>
        <EmptyState title="还没有里程" subtitle="添加航班后，这里会统计你的飞行里程" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Gradient name="night" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroLabel}>DISTANCE · 总里程</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.15}>
          {fmt(fp.totalKm)} <Text style={styles.heroUnit}>km</Text>
        </Text>
        <View style={styles.heroDivider} />
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{(fp.totalKm / EARTH_CIRCUMFERENCE_KM).toFixed(2)}</Text>
            <Text style={styles.heroStatLabel}>绕地球圈数</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>
              {Math.round((fp.totalKm / MOON_DISTANCE_KM) * 100)}%
            </Text>
            <Text style={styles.heroStatLabel}>地月距离</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{Math.round(fp.totalMinutes / 60)}h</Text>
            <Text style={styles.heroStatLabel}>飞行时长</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{fp.completedCount}</Text>
            <Text style={styles.heroStatLabel}>已飞段数</Text>
          </View>
        </View>
      </Gradient>

      {years.length > 0 ? (
        <Section title="年度里程" accent={colors.accent}>
          {years.map((y, i) => (
            <RankBar
              key={y.year}
              rank={i + 1}
              label={`${y.year} 年 · ${y.count} 段`}
              value={`${fmt(y.km)} km`}
              ratio={y.km / maxYearKm}
              color={colors.accent}
            />
          ))}
        </Section>
      ) : null}

      {routes.length > 0 ? (
        <Section title="常飞航线" accent={colors.accentTeal}>
          {routes.map((r, i) => (
            <RankBar
              key={r.key}
              rank={i + 1}
              label={`${r.from} → ${r.to}${r.km ? ` · 单段 ${fmt(r.km)} km` : ''}`}
              value={`${r.count} 次`}
              ratio={r.count / maxRouteCount}
              color={colors.accentTeal}
            />
          ))}
        </Section>
      ) : null}

      {longestFlights.length > 0 ? (
        <Section title="最远的飞行" accent={colors.accentCoral}>
          {longestFlights.map(({ trip, km }, i) => {
            const f = trip.flight!;
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/flight/${trip.id}`)}
                style={[styles.row, i === longestFlights.length - 1 ? styles.rowLast : null]}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="airplane" size={14} color={colors.accent} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {f.dep.iata} → {f.arr.iata}
                    <Text style={styles.rowCity}>
                      {'  '}
                      {f.dep.city ?? ''} - {f.arr.city ?? ''}
                    </Text>
                  </Text>
                  <Text style={styles.rowMeta}>
                    {formatDateLabel(f.date)} · {f.flightIata}
                    {f.durationMin ? ` · ${formatDuration(f.durationMin)}` : ''}
                  </Text>
                </View>
                <Text style={styles.rowKm}>{fmt(km)} km</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
              </Pressable>
            );
          })}
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },
  hero: {
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 16,
    overflow: 'hidden',
    ...shadow.card,
  },
  heroLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  heroValue: { color: '#fff', fontSize: 40, fontWeight: '800', marginTop: 6 },
  heroUnit: { fontSize: 18, fontWeight: '700', color: 'rgba(255,255,255,0.75)' },
  heroDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.35)',
    marginVertical: 14,
  },
  heroRow: { flexDirection: 'row' },
  heroStat: { flex: 1 },
  heroStatValue: { color: '#fff', fontSize: 20, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  rowLast: { borderBottomWidth: 0, paddingBottom: 0 },
  rowIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  rowCity: { color: colors.textDim, fontSize: 12, fontWeight: '500' },
  rowMeta: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  rowKm: { color: colors.accent, fontSize: 14, fontWeight: '800' },
});
