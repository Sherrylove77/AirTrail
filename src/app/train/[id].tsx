import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FitText } from '../../components/FitText';
import { EmptyState, InfoRow, Section } from '../../components/Section';
import { TrainCard } from '../../components/TrainCard';
import { TrainSilhouette } from '../../components/TrainSilhouette';
import { ModelPhoto } from '../../components/ModelPhoto';
import { TrainArt } from '../../components/ModelArt';
import { trainArtSlug, trainImage } from '../../services/modelImages';
import {
  TRAIN_CATEGORY_LABEL,
  estimateTripKm,
  trainCategory,
  trainModelIntroYear,
  trainProgress,
} from '../../services/railStats';
import {
  stubDraftFromTrainTrip,
  trainDurationMin,
  trainStatus,
  trainStubSourceId,
} from '../../services/trainTrips';
import { formatDateLabel, formatDuration } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

/** 动车详情二级页：出发牌卡 + 车型大图 + 行程信息 + 生成票根/编辑入口 */
export default function TrainDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { trainTrips, ticketStubs, addTicketStub, now } = useApp();
  const { width } = useWindowDimensions();
  const [message, setMessage] = useState<string | null>(null);
  const trip = trainTrips.find((t) => t.id === id);

  if (!trip) {
    return (
      <View style={styles.safe}>
        <Stack.Screen options={{ title: '动车详情' }} />
        <EmptyState
          title="记录不存在"
          subtitle="它可能已经被删除"
          action={
            <Pressable onPress={() => router.back()} style={styles.primary}>
              <Text style={styles.primaryText}>返回</Text>
            </Pressable>
          }
        />
      </View>
    );
  }

  const category = trainCategory(trip);
  const km = estimateTripKm(trip);
  const progress = trainStatus(trip, now) === 'running' ? trainProgress(trip, now) : null;
  const existingStub = ticketStubs.find(
    (s) => s.sourceTripId === trainStubSourceId(trip.id),
  );
  const introYear = trainModelIntroYear(trip.trainModel);

  async function onStub() {
    if (existingStub) {
      router.push(`/tickets/${existingStub.id}`);
      return;
    }
    const stub = await addTicketStub(stubDraftFromTrainTrip(trip!));
    setMessage('火车票根已生成到票根册。');
    router.push(`/tickets/${stub.id}`);
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          title: `${trip.trainNo} · ${trip.fromStation} → ${trip.toStation}`,
          headerTitle: () => (
            <FitText style={styles.headerTitle} maxFontSizeMultiplier={1.1}>
              {`${trip.trainNo} · ${trip.fromStation} → ${trip.toStation}`}
            </FitText>
          ),
        }}
      />
      <TrainCard trip={trip} now={now} onPress={() => {}} />

      <Section title="车型" accent={colors.accent}>
        <FitText style={styles.modelName}>{trip.trainModel ?? '车型未记'}</FitText>
        <Text style={styles.modelMeta}>
          {TRAIN_CATEGORY_LABEL[category]}
          {introYear ? ` · ${introYear} 年投运` : ''}
          {km != null ? ` · 估算里程约 ${Math.round(km)} km（直线距）` : ''}
        </Text>
        <View style={styles.artWrap}>
          <ModelPhoto
            image={trainImage(trip.trainModel)}
            width={Math.min(width - 72, 520)}
            height={Math.round(Math.min(width - 72, 520) * 0.5)}
          >
            <TrainArt
              slug={trainArtSlug(trip.trainModel)}
              width={Math.min(width - 72, 520)}
              height={Math.round(Math.min(width - 72, 520) * 0.5)}
            >
              <TrainSilhouette
                category={category}
                model={trip.trainModel}
                width={Math.min(width - 72, 520)}
              />
            </TrainArt>
          </ModelPhoto>
        </View>
        {!trip.trainModel ? (
          <Text style={styles.dim}>编辑记录补上车型后，会进入铁路专页的列车收藏。</Text>
        ) : null}
      </Section>

      <Section title="行程信息" accent={colors.accentTeal}>
        <InfoRow label="车次" value={trip.trainNo} />
        <InfoRow label="出发" value={`${trip.fromStation} · ${formatDateLabel(trip.depDate)} ${trip.depTime}`} />
        <InfoRow label="到达" value={`${trip.toStation} · ${formatDateLabel(trip.arrDate)} ${trip.arrTime}`} />
        <InfoRow label="时长" value={formatDuration(trainDurationMin(trip))} />
        {progress ? (
          <InfoRow
            label="进度估算"
            value={`${progress.percent}% · 剩余约 ${formatDuration(progress.remainMinutes)}${
              progress.remainKm != null ? ` / ${Math.round(progress.remainKm)} km` : ''
            }（按时刻估算）`}
          />
        ) : null}
        <InfoRow label="座位" value={trip.seat ?? '待填写'} />
        <InfoRow label="票价" value={trip.price ?? '待填写'} />
        {trip.companions ? <InfoRow label="同行人" value={trip.companions} /> : null}
        {trip.note ? <InfoRow label="备注" value={trip.note} /> : null}
        <InfoRow
          label="出发提醒"
          value={trip.reminderLeadMin ? `提前 ${trip.reminderLeadMin} 分钟` : '已关闭'}
        />
      </Section>

      <View style={styles.actions}>
        <Pressable onPress={() => void onStub()} style={styles.ghost}>
          <Ionicons name="ticket-outline" size={16} color={colors.accent} />
          <Text style={styles.ghostText}>
            {existingStub ? '查看已生成的票根' : '生成火车票根'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push(`/train/edit?id=${trip.id}`)}
          style={styles.primary}
        >
          <Text style={styles.primaryText}>编辑记录</Text>
        </Pressable>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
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
  headerTitle: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  modelName: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: 0.5 },
  modelMeta: { color: colors.textDim, fontSize: 13, marginTop: 4 },
  artWrap: { alignItems: 'center', paddingVertical: 8 },
  dim: { color: colors.textFaint, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10 },
  ghost: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghostText: { color: colors.accent, fontSize: 15, fontWeight: '800' },
  primary: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
  message: { color: colors.ok, fontSize: 13, fontWeight: '600', marginTop: 10 },
});
