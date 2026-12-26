import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { AirlineBadge } from '../AirlineBadge';
import { BrandMark, RouteArc } from '../Brand';
import { FitText } from '../FitText';
import { Section } from '../Section';
import { Barcode } from '../TravelDocs';
import { endClock } from '../../services/flightModel';
import { formatDuration } from '../../services/time';
import { colors, radius } from '../../theme';
import type { Flight, Trip } from '../../types';
import { CABIN_OPTIONS, boardingTag, group, pnrFor, shortDate } from './helpers';
import { BpCell } from './parts';

interface BoardingPassProps {
  trip: Trip;
  flight: Flight;
  now: number;
  travelerName: string;
  totalKm: number | null;
  onSetExtras: (id: string, patch: { cabin?: string | null; seat?: string | null }) => Promise<void>;
  onShareMessage: (message: string) => void;
}

export function BoardingPass({
  trip,
  flight: f,
  now,
  travelerName,
  totalKm,
  onSetExtras,
  onShareMessage,
}: BoardingPassProps) {
  const [seatInput, setSeatInput] = useState<string | null>(null);

  async function onShareBoardingPass() {
    const passenger = travelerName.trim() || 'TRAVELER';
    const lines = [
      `✈ ${f.airlineName ?? f.airlineIata ?? ''} ${f.flightIata}`,
      `${f.dep.iata} → ${f.arr.iata}   ${shortDate(f.date)}`,
      `出发 ${endClock(f.dep, 'best')} · 到达 ${endClock(f.arr, 'best')}`,
      trip.cabin ? `舱位 ${trip.cabin}` : null,
      trip.seat ? `座位 ${trip.seat}` : null,
      `旅客 ${passenger}`,
      `定位码 ${pnrFor(trip)}`,
    ].filter(Boolean);
    const text = lines.join('\n');
    try {
      await Share.share({ message: text, title: `${f.flightIata} 登机牌` });
    } catch {
      try {
        await Clipboard.setStringAsync(text);
        onShareMessage('已复制登机牌信息到剪贴板');
      } catch {
        onShareMessage('分享不可用，请稍后重试');
      }
    }
  }

  return (
    <Section
      title="登机牌"
      accent={colors.accent}
      right={
        <Pressable onPress={() => void onShareBoardingPass()} style={styles.bpShare}>
          <Ionicons name="share-outline" size={13} color={colors.accent} />
          <Text style={styles.bpShareText}>分享</Text>
        </Pressable>
      }
    >
      <View style={styles.bpCard}>
        <View style={styles.bpHead}>
          <AirlineBadge code={f.airlineIata} />
          <View style={styles.bpHeadText}>
            <FitText style={styles.bpAirline}>{f.airlineName ?? f.airlineIata ?? ''}</FitText>
            <FitText style={styles.bpFlight}>{f.flightIata}</FitText>
          </View>
          <View style={styles.bpDateBlock}>
            <Text style={styles.bpDate}>{shortDate(f.date)}</Text>
            <View style={styles.bpTag}>
              <Text style={styles.bpTagText}>{boardingTag(f, now)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.bpRoute}>
          <FitText style={styles.bpCode} maxFontSizeMultiplier={1.15}>{f.dep.iata}</FitText>
          <View style={styles.bpArc}>
            <RouteArc width={84} height={30} />
          </View>
          <FitText style={styles.bpCode} maxFontSizeMultiplier={1.15}>{f.arr.iata}</FitText>
          <BrandMark size={30} />
        </View>
        <FitText style={styles.bpCities}>
          {f.dep.city ?? f.dep.name ?? ''} → {f.arr.city ?? f.arr.name ?? ''}
        </FitText>

        <View style={styles.bpTimes}>
          <View style={styles.bpTimesLeft}>
            <Text style={styles.bpCellLabel}>DEPARTS 起飞 / 到达</Text>
            <FitText style={styles.bpTime} maxFontSizeMultiplier={1.15}>
              {endClock(f.dep, 'best')} → {endClock(f.arr, 'best')}
            </FitText>
          </View>
          <View style={styles.bpAircraft}>
            <Text style={styles.bpAircraftModel} numberOfLines={1}>
              {f.aircraft?.modelText ?? f.aircraft?.typeCode ?? '机型待补全'}
            </Text>
            <FitText style={styles.bpAircraftMeta}>
              {formatDuration(f.durationMin)}
              {totalKm != null ? ` · ${group(totalKm)} km` : ''}
            </FitText>
          </View>
        </View>

        <View style={styles.bpCells}>
          <BpCell label="FLIGHT 航班" value={f.flightIata} />
          <BpCell label="CABIN 舱位" value={trip.cabin ?? ''} />
          <BpCell label="SEAT 座位" value={trip.seat ?? ''} />
        </View>

        <View style={styles.bpDivider}>
          <View style={styles.bpNotch} />
          <View style={styles.bpDash} />
          <View style={styles.bpNotch} />
        </View>

        <View style={styles.bpStub}>
          <View style={styles.bpStubText}>
            <Text style={styles.bpName} numberOfLines={1}>
              {(travelerName || 'TRAVELER').toUpperCase()}
            </Text>
            <Text style={styles.bpPnr} selectable>
              # {pnrFor(trip)}
            </Text>
          </View>
          <Barcode value={pnrFor(trip)} height={38} color={colors.paper} />
        </View>
      </View>

      <View style={styles.bpEditRow}>
        <Text style={styles.bpEditLabel}>舱位</Text>
        <View style={styles.bpChips}>
          {CABIN_OPTIONS.map((option) => {
            const active = (trip.cabin ?? '') === option.value;
            return (
              <Pressable
                key={option.value || 'none'}
                onPress={() => void onSetExtras(trip.id, { cabin: option.value || null })}
                style={[styles.bpChip, active ? styles.bpChipActive : null]}
              >
                <Text style={[styles.bpChipText, active ? styles.bpChipTextActive : null]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <TextInput
        value={seatInput ?? trip.seat ?? ''}
        onChangeText={setSeatInput}
        onEndEditing={() => {
          if (seatInput != null) void onSetExtras(trip.id, { seat: seatInput.trim() || null });
        }}
        placeholder="座位号，如 20A"
        placeholderTextColor={colors.textFaint}
        autoCapitalize="characters"
        style={styles.bpSeatInput}
      />
      <Text style={styles.disclaimer}>
        登机牌信息（舱位、座位）由你手动填写，仅保存在本机；定位码为本地生成的展示用编号。
      </Text>
    </Section>
  );
}

const styles = StyleSheet.create({
  bpShare: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bpShareText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  bpCard: {
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  bpHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bpHeadText: { flex: 1, minWidth: 0 },
  bpAirline: { color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  bpFlight: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 2 },
  bpDateBlock: { alignItems: 'flex-end', gap: 5 },
  bpDate: { color: colors.text, fontSize: 14, fontWeight: '800' },
  bpTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHi,
  },
  bpTagText: { color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  bpRoute: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  bpCode: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: 1.5, flexShrink: 1, fontVariant: ['tabular-nums'] },
  bpArc: { flex: 1, minWidth: 40, alignItems: 'center', overflow: 'hidden' },
  bpCities: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  bpTimes: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 12, gap: 12 },
  bpTimesLeft: { flex: 1, minWidth: 0 },
  bpTime: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: 0.5, marginTop: 2, fontVariant: ['tabular-nums'] },
  bpAircraft: {
    maxWidth: 132,
    flexShrink: 1,
    backgroundColor: colors.surfaceHi,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'flex-end',
  },
  bpAircraftModel: { color: colors.text, fontSize: 12, fontWeight: '700' },
  bpAircraftMeta: { color: colors.textDim, fontSize: 10, marginTop: 2 },
  bpCells: { flexDirection: 'row', gap: 10, marginTop: 14 },
  bpCellLabel: { color: colors.textFaint, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  bpDivider: { flexDirection: 'row', alignItems: 'center', marginTop: 16, marginHorizontal: -14 },
  bpNotch: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  bpDash: {
    flex: 1,
    height: 1,
    marginHorizontal: 6,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.gold,
  },
  bpStub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    backgroundColor: colors.bgDeep,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bpStubText: { flex: 1 },
  bpName: { color: colors.paper, fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  bpPnr: { color: colors.gold, fontSize: 11, fontWeight: '600', marginTop: 3, letterSpacing: 1 },
  bpEditRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  bpEditLabel: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  bpChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  bpChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bpChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  bpChipText: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  bpChipTextActive: { color: colors.paper },
  bpSeatInput: {
    marginTop: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
    letterSpacing: 1,
  },
  disclaimer: { color: colors.textFaint, fontSize: 11, marginTop: 8, lineHeight: 16 },
});
