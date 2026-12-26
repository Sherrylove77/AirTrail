import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  kindLabel,
  maskSecret,
  templateFor,
  TICKET_KINDS,
  type TicketStub,
} from '../services/ticketStubs';
import { formatDateLabel } from '../services/time';
import { FitText } from './FitText';

/**
 * 票根卡面（原创模板）：深绿鎏金 / 米纸复古 / 黑金演出 / 极简白。
 * 有照片时照片作背景 + 深色罩层保文字可读。禁止仿官方票面。
 */
export function TicketStubCard({
  stub,
  onPress,
  flipped = false,
}: {
  stub: TicketStub;
  onPress?: () => void;
  /** 翻面：回忆文字与照片 */
  flipped?: boolean;
}) {
  const t = templateFor(stub);
  const icon = TICKET_KINDS.find((k) => k.value === stub.kind)?.icon ?? 'ticket-outline';
  const route =
    stub.from || stub.to ? `${stub.from ?? ''}${stub.from && stub.to ? ' → ' : ''}${stub.to ?? ''}` : null;
  const meta = [
    formatDateLabel(stub.date),
    stub.time,
    stub.venue,
    stub.seat,
    stub.price,
  ]
    .filter(Boolean)
    .join(' · ');

  const body = flipped ? (
    <View style={styles.body}>
      <View style={styles.headRow}>
        <Text style={[styles.kind, { color: t.accent }]}>回忆 · MEMORY</Text>
        <Ionicons name="refresh-outline" size={15} color={t.dim} />
      </View>
      <Text style={[styles.memory, { color: t.text }]}>
        {stub.memory || '还没有写下回忆，编辑这张票根补一句吧。'}
      </Text>
      {stub.companions ? (
        <Text style={[styles.meta, { color: t.dim }]}>同行：{stub.companions}</Text>
      ) : null}
      {stub.secretCode ? (
        <Text style={[styles.meta, { color: t.dim }]}>编号 {maskSecret(stub.secretCode)}</Text>
      ) : null}
      <Text style={[styles.foot, { color: t.dim }]}>纪念票根 · 不可乘车/入场</Text>
    </View>
  ) : (
    <View style={styles.body}>
      <View style={styles.headRow}>
        <View style={styles.kindRow}>
          <Ionicons name={icon as never} size={14} color={t.accent} />
          <Text style={[styles.kind, { color: t.accent }]}>
            {kindLabel(stub.kind).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.date, { color: t.dim }]}>
          {stub.date.replace(/-/g, '.')}
          {stub.time ? ` ${stub.time}` : ''}
        </Text>
      </View>
      <Text style={[styles.title, { color: t.text }]} numberOfLines={2}>
        {stub.title}
      </Text>
      {stub.subtitle ? (
        <Text style={[styles.subtitle, { color: t.dim }]} numberOfLines={1}>
          {stub.subtitle}
        </Text>
      ) : null}
      {route && route !== stub.title ? (
        <FitText style={[styles.route, { color: t.text }]}>
          {route}
        </FitText>
      ) : null}
      <View style={[styles.dash, { borderColor: t.line }]} />
      <View style={styles.footRow}>
        <Text style={[styles.meta, { color: t.dim }]} numberOfLines={1}>
          {meta}
        </Text>
        <Text style={[styles.foot, { color: t.dim }]}>AIRTRAIL 票根册</Text>
      </View>
    </View>
  );

  const card = (
    <View style={[styles.card, { backgroundColor: t.bg, borderColor: t.line }]}>
      {stub.photoUri ? (
        <>
          <Image source={{ uri: stub.photoUri }} style={styles.photo} resizeMode="cover" />
          <View style={styles.photoShade} />
        </>
      ) : null}
      <View style={[styles.accentBar, { backgroundColor: t.accent }]} />
      {body}
    </View>
  );

  if (!onPress) return card;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => (pressed ? styles.pressed : null)}>
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 150,
  },
  pressed: { opacity: 0.88 },
  photo: { ...StyleSheet.absoluteFill },
  photoShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8,20,16,0.55)',
  },
  accentBar: { height: 4 },
  body: { padding: 16, gap: 7 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kind: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  date: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: 0.3, lineHeight: 28 },
  subtitle: { fontSize: 13, fontWeight: '600' },
  route: { fontSize: 15, fontWeight: '700' },
  dash: { borderTopWidth: 1, borderStyle: 'dashed', marginVertical: 4 },
  footRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  meta: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  foot: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  memory: { fontSize: 17, fontWeight: '600', lineHeight: 26, minHeight: 64 },
});
