import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AirlineBadge } from '../../components/AirlineBadge';
import { EmptyState, Section } from '../../components/Section';
import { computeFootprint } from '../../services/stats';
import { formatDateLabel } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

/** 航司二级页：常飞航司列表，点选查看该航司的航班。 */
export default function AirlinesScreen() {
  const router = useRouter();
  const { trips, now } = useApp();
  const fp = useMemo(() => computeFootprint(trips, now), [trips, now]);
  const [selected, setSelected] = useState<string | null>(null);

  const selectedTrips = useMemo(
    () =>
      selected
        ? trips
            .filter((t) => t.flight?.airlineIata === selected)
            .sort((a, b) => (a.date < b.date ? 1 : -1))
        : [],
    [trips, selected],
  );
  const selectedName = fp.airlines.find((a) => a.code === selected)?.name;

  if (fp.airlines.length === 0) {
    return (
      <View style={styles.safe}>
        <EmptyState title="还没有航司记录" subtitle="添加航班后，这里会统计你常飞的航司" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Text style={styles.summary}>共乘坐 {fp.airlines.length} 家航司 · 点选查看航班</Text>
      <View style={styles.card}>
        {fp.airlines.map((a, i) => (
          <Pressable
            key={a.code}
            onPress={() => setSelected(selected === a.code ? null : a.code)}
            style={[
              styles.row,
              i === fp.airlines.length - 1 ? styles.rowLast : null,
              selected === a.code ? styles.rowActive : null,
            ]}
          >
            <AirlineBadge code={a.code} size={38} />
            <Text style={styles.rowTitle} numberOfLines={1}>
              {a.name}
            </Text>
            <Text style={styles.count}>{a.count} 段</Text>
            <Ionicons
              name={selected === a.code ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.textFaint}
            />
          </Pressable>
        ))}
      </View>

      {selected ? (
        <Section title={`${selectedName ?? selected} 的航班`} accent={colors.accent}>
          {selectedTrips.map((trip, i) => {
            const f = trip.flight!;
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/flight/${trip.id}`)}
                style={[styles.flightRow, i === selectedTrips.length - 1 ? styles.rowLast : null]}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="airplane" size={14} color={colors.accent} />
                </View>
                <View style={styles.flightText}>
                  <Text style={styles.flightTitle}>
                    {f.dep.iata} → {f.arr.iata}
                    <Text style={styles.flightCity}>
                      {'  '}
                      {f.dep.city ?? ''} - {f.arr.city ?? ''}
                    </Text>
                  </Text>
                  <Text style={styles.flightMeta}>
                    {formatDateLabel(f.date)} · {f.flightIata}
                  </Text>
                </View>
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
  summary: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 16,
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
  rowActive: { backgroundColor: colors.surfaceAlt },
  codeBadge: {
    minWidth: 42,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: colors.bgDeep,
    alignItems: 'center',
  },
  codeText: { color: colors.gold, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  rowTitle: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  count: { color: colors.accent, fontSize: 14, fontWeight: '800' },
  flightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  rowIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flightText: { flex: 1 },
  flightTitle: { color: colors.text, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  flightCity: { color: colors.textDim, fontSize: 12, fontWeight: '500' },
  flightMeta: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
});
