import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { AircraftSilhouette } from '../../components/AircraftSilhouette';
import { ModelPhoto } from '../../components/ModelPhoto';
import { aircraftImage } from '../../services/modelImages';
import { FitText } from '../../components/FitText';
import { Chips, EmptyState, Section } from '../../components/Section';
import { computeAircraftCollection } from '../../services/aircraftCollection';
import { useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';

type YearFilter = 'all' | number;

const PALETTE = [colors.accent, colors.accentTeal, colors.accentViolet, colors.accentCoral, colors.ok];

/**
 * 机型收藏页（参考飞行日志机型页形态）：N 种机型、最近解锁特殊机型
 * 大图、制造商计数、常见机型排行、最近解锁列表。示意为原创 SVG。
 */
export default function AircraftCollectionScreen() {
  const { trips, now } = useApp();
  const { width } = useWindowDimensions();
  const [year, setYear] = useState<YearFilter>('all');
  const collection = useMemo(
    () => computeAircraftCollection(trips, now, year),
    [trips, now, year],
  );
  const special = collection.special;
  const artWidth = Math.min(width - 72, 520);

  if (collection.typeCount === 0) {
    return (
      <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
        <EmptyState
          title="还没有解锁机型"
          subtitle="已完成航班带机型数据后，这里会出现机型收藏；手动添加时填写机型代码也可以"
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <View style={styles.headRow}>
        <Text style={styles.bigCount}>{collection.typeCount}</Text>
        <Text style={styles.bigCountLabel}>种机型</Text>
        <Text style={styles.headMeta}>
          已知机型 {collection.knownCount} 段
          {collection.unknownCount > 0 ? ` · 未知 ${collection.unknownCount} 段` : ''}
        </Text>
      </View>

      {collection.years.length > 1 ? (
        <Chips
          options={[
            { label: '全部', value: 'all' as const },
            ...collection.years.map((y) => ({ label: `${y}`, value: y })),
          ]}
          value={year}
          onChange={setYear}
        />
      ) : null}

      {special ? (
        <Section title="特殊机型 · 最近解锁" accent={colors.accent}>
          <FitText style={styles.specialName}>{special.name}</FitText>
          <View style={styles.artWrap}>
            <ModelPhoto image={aircraftImage(special.code, special.name)} width={artWidth} height={Math.round(artWidth * 0.5)}>
              <AircraftSilhouette typeCode={special.code} modelText={special.name} width={artWidth} />
            </ModelPhoto>
          </View>
          <Text style={styles.specialMeta}>
            第 {collection.typeCount} 个机型，解锁！{special.firstRoute} {special.firstFlightIata}
            {' · '}
            {special.firstDate.replaceAll('-', '/')}
          </Text>
          <View style={styles.manuRow}>
            {collection.manufacturers.map((m) => (
              <View key={m.name} style={styles.manuChip}>
                <Ionicons name="airplane-outline" size={13} color={colors.accent} />
                <Text style={styles.manuText}>{m.name}</Text>
                <View style={styles.manuBadge}>
                  <Text style={styles.manuBadgeText}>{m.types}</Text>
                </View>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="常见机型" accent={colors.accentTeal}>
        {collection.items.map((item, i) => (
          <View key={item.name} style={styles.rankRow}>
            <View
              style={[
                styles.rankBar,
                {
                  width: `${Math.max(18, Math.round(item.share * 100))}%`,
                  backgroundColor: PALETTE[i % PALETTE.length],
                },
              ]}
            />
            <View style={styles.rankMain}>
              <FitText style={styles.rankName}>{item.name}</FitText>
              <Text style={styles.rankMeta}>
                {item.count} 次 · {Math.round(item.share * 100)}%
              </Text>
            </View>
            <ModelPhoto
              image={aircraftImage(item.code, item.name)}
              width={width >= 700 ? 170 : 118}
              height={width >= 700 ? 92 : 64}
              showCredit={false}
            >
              <AircraftSilhouette
                typeCode={item.code}
                modelText={item.name}
                width={width >= 700 ? 170 : 118}
              />
            </ModelPhoto>
          </View>
        ))}
      </Section>

      <Text style={styles.creditNote}>
        机型照片来自 Wikimedia Commons（自由许可，作者与许可见特殊机型大图下方）；无照片的机型显示原创示意。
      </Text>

      <Section title="最近解锁机型" accent={colors.accentCoral}>
        {collection.recentUnlocks.slice(0, 8).map((item) => (
          <View key={item.name} style={styles.unlockRow}>
            <ModelPhoto image={aircraftImage(item.code, item.name)} width={104} height={58} showCredit={false}>
              <AircraftSilhouette typeCode={item.code} modelText={item.name} width={104} />
            </ModelPhoto>
            <View style={styles.unlockText}>
              <FitText style={styles.unlockName}>{item.name}</FitText>
              <Text style={styles.unlockMeta}>
                {item.manufacturer} · 乘坐 {item.count} 次
              </Text>
              <Text style={styles.unlockMeta}>
                {item.firstDate.replaceAll('-', '/')} 解锁 · {item.firstRoute} {item.firstFlightIata}
              </Text>
            </View>
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  creditNote: { color: colors.textFaint, fontSize: 11, lineHeight: 16, marginBottom: 14 },
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  headRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  bigCount: { color: colors.primary, fontSize: 52, fontWeight: '800', lineHeight: 56 },
  bigCountLabel: { color: colors.text, fontSize: 18, fontWeight: '800' },
  headMeta: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
  specialName: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: 0.5 },
  artWrap: { alignItems: 'center', paddingVertical: 6 },
  specialMeta: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  manuRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  manuChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  manuText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  manuBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  manuBadgeText: { color: colors.paper, fontSize: 11, fontWeight: '800' },
  rankRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 8,
    ...shadow.card,
  },
  rankBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.22,
  },
  rankMain: { flex: 1, minWidth: 0, gap: 2 },
  rankName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  rankMeta: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  unlockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  unlockText: { flex: 1, minWidth: 0, gap: 3 },
  unlockName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  unlockMeta: { color: colors.textDim, fontSize: 12 },
});
