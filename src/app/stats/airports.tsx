import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../../components/Section';
import { countryName, flagEmoji } from '../../services/airports';
import { computeFootprint } from '../../services/stats';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

/** 机场二级页：到访机场列表，点进单个机场查看详情与相关航班。 */
export default function AirportsScreen() {
  const router = useRouter();
  const { trips, now } = useApp();
  const fp = useMemo(() => computeFootprint(trips, now), [trips, now]);

  if (fp.airports.length === 0) {
    return (
      <View style={styles.safe}>
        <EmptyState title="还没有机场记录" subtitle="添加航班后，这里会列出你到访过的机场" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Text style={styles.summary}>
        共到访 {fp.airportCount} 座机场 · {fp.countryCount} 个国家 / 地区
      </Text>
      <View style={styles.card}>
        {fp.airports.map((a, i) => (
          <Pressable
            key={a.iata}
            onPress={() => router.push(`/stats/airport/${a.iata}`)}
            style={[styles.row, i === fp.airports.length - 1 ? styles.rowLast : null]}
          >
            <Text style={styles.flag}>{flagEmoji(a.country)}</Text>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>
                {a.iata}
                {a.city ? <Text style={styles.rowCity}> · {a.city}</Text> : null}
              </Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {[a.name, a.country ? countryName(a.country) : null].filter(Boolean).join(' · ') ||
                  '机场信息待补全'}
              </Text>
            </View>
            <View style={styles.visits}>
              <Text style={styles.visitsValue}>{a.visits}</Text>
              <Text style={styles.visitsLabel}>次</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },
  summary: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  rowLast: { borderBottomWidth: 0 },
  flag: { fontSize: 22 },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  rowCity: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  rowMeta: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  visits: { alignItems: 'center', minWidth: 34 },
  visitsValue: { color: colors.accent, fontSize: 17, fontWeight: '800' },
  visitsLabel: { color: colors.textFaint, fontSize: 10 },
});
