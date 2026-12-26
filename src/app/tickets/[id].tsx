import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type Svg from 'react-native-svg';
import { Chips, EmptyState, InfoRow, Section } from '../../components/Section';
import { TicketShareImage, type ShareRatio } from '../../components/TicketShareImage';
import { TicketStubCard } from '../../components/TicketStubCard';
import { readPhotoBase64, sharePngBase64 } from '../../services/ticketPhotos';
import { kindLabel, maskSecret } from '../../services/ticketStubs';
import { formatDateLabel } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

/** 票根详情：点卡面翻面看回忆；分享图 3:4 / 1:1 导出 PNG。 */
export default function TicketDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { ticketStubs, removeTicketStub } = useApp();
  const { width } = useWindowDimensions();
  const stub = ticketStubs.find((s) => s.id === params.id);

  const [flipped, setFlipped] = useState(false);
  const [ratio, setRatio] = useState<ShareRatio>('3:4');
  const [photoDataUri, setPhotoDataUri] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const shareRef = useRef<Svg | null>(null);

  useEffect(() => {
    let alive = true;
    if (stub?.photoUri) {
      void readPhotoBase64(stub.photoUri).then((photo) => {
        if (alive) {
          setPhotoDataUri(photo ? `data:${photo.mime};base64,${photo.base64}` : null);
        }
      });
    }
    return () => {
      alive = false;
    };
  }, [stub?.photoUri]);

  if (!stub) {
    return (
      <View style={styles.safe}>
        <EmptyState title="票根不存在" subtitle="可能已被删除，返回票根册看看" />
      </View>
    );
  }

  async function onShare() {
    if (!shareRef.current || sharing) return;
    setSharing(true);
    setMessage(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('生成分享图超时')), 15000);
        shareRef.current?.toDataURL((data) => {
          clearTimeout(timer);
          if (data) resolve(data);
          else reject(new Error('生成分享图失败'));
        });
      });
      await sharePngBase64(base64, `airtrail-ticket-${stub!.date}-${ratio.replace(':', 'x')}.png`);
      setMessage('分享图已生成，编号已打码并标注纪念票根。');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '分享失败');
    } finally {
      setSharing(false);
    }
  }

  function onDelete() {
    Alert.alert('删除这张票根？', '照片会一并删除，无法撤销。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void removeTicketStub(stub!.id).then(() => router.back());
        },
      },
    ]);
  }

  const shareWidth = Math.min(width - 72, 360);

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <TicketStubCard stub={stub} flipped={flipped} onPress={() => setFlipped((v) => !v)} />
      <Text style={styles.flipHint}>点卡面{flipped ? '翻回正面' : '翻面看回忆'}</Text>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push(`/tickets/edit?id=${stub.id}`)}
          style={styles.actionBtn}
        >
          <Ionicons name="create-outline" size={15} color={colors.accent} />
          <Text style={styles.actionText}>编辑</Text>
        </Pressable>
        <Pressable onPress={onDelete} style={[styles.actionBtn, styles.deleteBtn]}>
          <Ionicons name="trash-outline" size={15} color={colors.bad} />
          <Text style={[styles.actionText, { color: colors.bad }]}>删除</Text>
        </Pressable>
      </View>

      <Section title="票根信息" accent={colors.accent}>
        <InfoRow label="票种" value={kindLabel(stub.kind)} />
        <InfoRow
          label="日期"
          value={`${formatDateLabel(stub.date)}${stub.time ? ` ${stub.time}` : ''}`}
        />
        {stub.from || stub.to ? (
          <InfoRow label="起讫" value={`${stub.from ?? ''} → ${stub.to ?? ''}`} />
        ) : null}
        {stub.venue ? <InfoRow label="场馆" value={stub.venue} /> : null}
        {stub.seat ? <InfoRow label="座位" value={stub.seat} /> : null}
        {stub.price ? <InfoRow label="票价" value={stub.price} /> : null}
        {stub.companions ? <InfoRow label="同行" value={stub.companions} /> : null}
        {stub.secretCode ? <InfoRow label="编号" value={maskSecret(stub.secretCode) ?? ''} /> : null}
        {stub.memory ? <InfoRow label="回忆" value={stub.memory} /> : null}
      </Section>

      {stub.photoUri ? (
        <Section title="照片" accent={colors.accentTeal}>
          <Image source={{ uri: stub.photoUri }} style={styles.photo} resizeMode="cover" />
        </Section>
      ) : null}

      <Section title="分享图" accent={colors.accentViolet}>
        <Chips
          options={[
            { label: '3:4 竖版', value: '3:4' as const },
            { label: '1:1 方图', value: '1:1' as const },
          ]}
          value={ratio}
          onChange={setRatio}
        />
        <View style={styles.sharePreview}>
          <TicketShareImage
            ref={shareRef}
            stub={stub}
            ratio={ratio}
            width={shareWidth}
            photoDataUri={stub.photoUri ? photoDataUri : null}
          />
        </View>
        <Pressable
          onPress={() => void onShare()}
          disabled={sharing}
          style={[styles.shareBtn, sharing ? styles.disabled : null]}
        >
          <Ionicons name="share-outline" size={16} color={colors.paper} />
          <Text style={styles.shareBtnText}>{sharing ? '正在生成…' : '导出分享图'}</Text>
        </Pressable>
        <Text style={styles.note}>
          分享图自动标注「纪念票根 · 不可乘车/入场」，证件号/取票码等编号默认打码。
        </Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </Section>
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
  flipHint: {
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteBtn: { borderColor: colors.bad },
  actionText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  photo: { width: '100%', height: 260, borderRadius: radius.md, marginTop: 4 },
  sharePreview: { alignItems: 'center', marginTop: 14, marginBottom: 14 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  disabled: { opacity: 0.45 },
  shareBtnText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 10 },
  message: { color: colors.ok, fontSize: 13, fontWeight: '600', marginTop: 8 },
});
