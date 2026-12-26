import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gradient } from '../../../components/Gradient';
import { EmptyState, InfoRow, Section } from '../../../components/Section';
import { countryName, flagEmoji, getAirport } from '../../../services/airports';
import { flightKm } from '../../../services/stats';
import { formatDateLabel, formatDuration } from '../../../services/time';
import { useApp } from '../../../state/AppContext';
import { colors, radius, shadow } from '../../../theme';

/** 单个机场详情：基本信息、到访统计与进出港航班。 */
export default function AirportDetailScreen() {
  const router = useRouter();
  const { iata } = useLocalSearchParams<{ iata: string }>();
  const code = (iata ?? '').toUpperCase();
  const { trips } = useApp();
  const ref = getAirport(code);

  const related = trips
    .filter((t) => t.flight && (t.flight.dep.iata === code || t.flight.arr.iata === code))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const stats = (() => {
    let departures = 0;
    let arrivals = 0;
    const partners = new Map<string, number>();
    for (const t of related) {
      const f = t.flight!;
      if (f.dep.iata === code) {
        departures += 1;
        partners.set(f.arr.iata, (partners.get(f.arr.iata) ?? 0) + 1);
      }
      if (f.arr.iata === code) {
        arrivals += 1;
        partners.set(f.dep.iata, (partners.get(f.dep.iata) ?? 0) + 1);
      }
    }
    const topPartners = [...partners.entries()]
      .map(([partner, count]) => ({ partner, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const dates = related.map((t) => t.date).sort();
    return {
      departures,
      arrivals,
      topPartners,
      first: dates[0] ?? null,
      last: dates[dates.length - 1] ?? null,
    };
  })();

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Gradient name="night" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroFlag}>{flagEmoji(ref?.country)}</Text>
        <Text style={styles.heroCode} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15}>{code}</Text>
        <Text style={styles.heroName}>{ref?.name ?? '机场信息待补全'}</Text>
        <Text style={styles.heroMeta}>
          {[ref?.city, ref?.country ? countryName(ref.country) : null].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.heroDivider} />
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{stats.departures + stats.arrivals}</Text>
            <Text style={styles.heroStatLabel}>到访次数</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{stats.departures}</Text>
            <Text style={styles.heroStatLabel}>出发</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{stats.arrivals}</Text>
            <Text style={styles.heroStatLabel}>到达</Text>
          </View>
        </View>
      </Gradient>

      <Section title="机场信息" accent={colors.accent}>
        <InfoRow label="三字码" value={code} />
        {ref?.name ? <InfoRow label="名称" value={ref.name} /> : null}
        {ref?.city ? <InfoRow label="城市" value={ref.city} /> : null}
        {ref?.country ? (
          <InfoRow label="国家 / 地区" value={`${flagEmoji(ref.country)} ${countryName(ref.country)}`} />
        ) : null}
        {ref?.timezone ? <InfoRow label="时区" value={ref.timezone} /> : null}
        {ref?.lat != null && ref?.lng != null ? (
          <InfoRow label="坐标" value={`${ref.lat.toFixed(3)}, ${ref.lng.toFixed(3)}`} />
        ) : null}
        {stats.first ? <InfoRow label="首次到访" value={formatDateLabel(stats.first)} /> : null}
        {stats.last && stats.last !== stats.first ? (
          <InfoRow label="最近到访" value={formatDateLabel(stats.last)} />
        ) : null}
      </Section>

      {stats.topPartners.length > 0 ? (
        <Section title="常飞往来" accent={colors.accentTeal}>
          <View style={styles.partnerRow}>
            {stats.topPartners.map((p) => (
              <Pressable
                key={p.partner}
                onPress={() => router.push(`/stats/airport/${p.partner}`)}
                style={styles.partnerChip}
              >
                <Text style={styles.partnerText}>
                  {p.partner} · {p.count} 次
                </Text>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="相关航班" accent={colors.accentCoral}>
        {related.length === 0 ? (
          <EmptyState title="暂无相关航班" subtitle="这个机场还没有进出港记录" />
        ) : (
          related.map((trip, i) => {
            const f = trip.flight!;
            const outbound = f.dep.iata === code;
            const km = flightKm(trip);
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/flight/${trip.id}`)}
                style={[styles.row, i === related.length - 1 ? styles.rowLast : null]}
              >
                <View style={styles.rowIcon}>
                  <Ionicons
                    name={outbound ? 'airplane-outline' : 'airplane'}
                    size={14}
                    color={colors.accent}
                    style={outbound ? undefined : styles.flip}
                  />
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
                    {km ? ` · ${km.toLocaleString('en-US')} km` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
              </Pressable>
            );
          })
        )}
      </Section>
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
  heroFlag: { fontSize: 26 },
  heroCode: { color: '#fff', fontSize: 40, fontWeight: '800', letterSpacing: 2, marginTop: 4 },
  heroName: { color: 'rgba(255,255,255,0.92)', fontSize: 16, fontWeight: '700', marginTop: 4 },
  heroMeta: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 3 },
  heroDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.35)',
    marginVertical: 14,
  },
  heroRow: { flexDirection: 'row' },
  heroStat: { flex: 1 },
  heroStatValue: { color: '#fff', fontSize: 22, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 3 },
  partnerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  partnerChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  partnerText: { color: colors.text, fontSize: 13, fontWeight: '700' },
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
  flip: { transform: [{ rotate: '90deg' }] },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  rowCity: { color: colors.textDim, fontSize: 12, fontWeight: '500' },
  rowMeta: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
});
