import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FitText } from '../../../components/FitText';
import { EmptyState, InfoRow, Section } from '../../../components/Section';
import { TrainCard } from '../../../components/TrainCard';
import { computeRailOverview } from '../../../services/railStats';
import { stationCoord } from '../../../services/stations';
import { useApp } from '../../../state/AppContext';
import { colors, radius } from '../../../theme';

/** 车站页：到访次数 / 首末次 / 相关行程（参考 RailDek 车站页形态） */
export default function RailStationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string }>();
  const { trainTrips, now } = useApp();
  const name = params.name ? decodeURIComponent(params.name) : '';
  const overview = useMemo(() => computeRailOverview(trainTrips, now), [trainTrips, now]);
  const station = overview.stations.find((s) => s.name === name);
  const coord = stationCoord(name);
  const related = useMemo(
    () =>
      trainTrips
        .filter((t) => t.fromStation === name || t.toStation === name)
        .sort((a, b) => b.depDate.localeCompare(a.depDate)),
    [trainTrips, name],
  );

  if (!station && related.length === 0) {
    return (
      <View style={styles.safe}>
        <EmptyState title="车站不存在" subtitle="可能还没有到访记录" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>STATION · 车站</Text>
        <FitText style={styles.heroName}>{name}</FitText>
        <View style={styles.trackRow}>
          <View style={styles.trackDot} />
          <View style={styles.trackLine} />
          <Ionicons name="train-outline" size={15} color={colors.gold} />
          <View style={styles.trackLine} />
          <View style={styles.trackDot} />
        </View>
        <View style={styles.heroKpis}>
          <View style={styles.heroKpi}>
            <FitText style={styles.heroKpiValue}>{station?.visits ?? 0}</FitText>
            <Text style={styles.heroKpiLabel}>到访次数</Text>
          </View>
          <View style={styles.heroKpi}>
            <FitText style={styles.heroKpiValue}>{related.length}</FitText>
            <Text style={styles.heroKpiLabel}>相关行程</Text>
          </View>
          <View style={styles.heroKpi}>
            <FitText style={styles.heroKpiValue}>
              {coord ? `${coord.lat.toFixed(2)}°` : '未定位'}
            </FitText>
            <Text style={styles.heroKpiLabel}>{coord ? `纬度 · 经度 ${coord.lng.toFixed(2)}°` : '坐标'}</Text>
          </View>
        </View>
      </View>

      <Section title="到访记录" accent={colors.accent}>
        <InfoRow label="首次到访" value={station?.firstDate ?? '—'} />
        <InfoRow label="最近到访" value={station?.lastDate ?? '—'} />
        <InfoRow
          label="坐标"
          value={coord ? `${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}` : '暂未定位'}
        />
      </Section>

      <Section title="相关行程" accent={colors.accentTeal}>
        {related.map((trip) => (
          <View key={trip.id} style={styles.tripWrap}>
            <TrainCard
              trip={trip}
              now={now}
              onPress={() => router.push(`/train/edit?id=${trip.id}`)}
            />
          </View>
        ))}
        {related.length === 0 ? <Text style={styles.dim}>暂无相关行程</Text> : null}
      </Section>

      <Pressable onPress={() => router.push('/add?kind=train')} style={styles.addBtn}>
        <Ionicons name="add" size={15} color={colors.paper} />
        <Text style={styles.addText}>添加动车记录</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.45)',
    padding: 18,
    marginBottom: 14,
  },
  eyebrow: { color: colors.gold, fontSize: 10, fontWeight: '700', letterSpacing: 2.4 },
  heroName: { color: colors.paper, fontSize: 32, fontWeight: '800', letterSpacing: 1, marginTop: 6 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14 },
  trackDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.primary,
  },
  trackLine: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold },
  heroKpis: { flexDirection: 'row', gap: 12 },
  heroKpi: { flex: 1, minWidth: 0 },
  heroKpiValue: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  heroKpiLabel: { color: 'rgba(245,239,227,0.58)', fontSize: 10, fontWeight: '700', marginTop: 3 },
  tripWrap: { marginBottom: 10 },
  dim: { color: colors.textFaint, fontSize: 13 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  addText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
});
