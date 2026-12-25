import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chips } from '../components/Section';
import { SwipeActions } from '../components/SwipeActions';
import { MrzStrip } from '../components/TravelDocs';
import { countryName, flagEmoji } from '../services/airports';
import { checkPassport, checkVisa, docStatusHint } from '../services/docCompliance';
import { useApp } from '../state/AppContext';
import { colors, radius } from '../theme';
import type { PassportDoc, VisaDoc } from '../types';

type Tab = 'passport' | 'visa';

function mrzHolder(name: string): string {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .replace(/ +/g, '<');
  return cleaned || 'TRAVELER';
}

/** 圆形签证章，纯装饰。 */
function Stamp({ text, tone }: { text: string; tone: string }) {
  return (
    <View style={[styles.stamp, { borderColor: tone }]}>
      <Text style={[styles.stampTop, { color: tone }]}>VISA</Text>
      <Text style={[styles.stampText, { color: tone }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function PassportCard({ doc }: { doc: PassportDoc }) {
  return (
    <LinearGradient
      colors={['#14503D', '#0E3B2E']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.passport}
    >
      <View style={styles.passportTop}>
        <Text style={styles.passportFlag}>{flagEmoji(doc.country)}</Text>
        <Ionicons name="globe-outline" size={20} color={colors.gold} />
      </View>
      <Text style={styles.passportCountry} numberOfLines={1}>
        {countryName(doc.country) || doc.country}
      </Text>
      <Text style={styles.passportWord}>{doc.kind === 'id' ? 'IDENTITY' : 'PASSPORT'}</Text>
      {doc.number || doc.placeOfIssue ? (
        <Text style={styles.passportMeta} numberOfLines={1}>
          {[doc.number, doc.placeOfIssue].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      <View style={styles.passportFoot}>
        <View>
          <Text style={styles.passportFootLabel}>HOLDER</Text>
          <Text style={styles.passportFootValue} numberOfLines={1}>
            {doc.holderName || '—'}
          </Text>
        </View>
        <View style={styles.passportFootRight}>
          <Text style={styles.passportFootLabel}>VALID UNTIL</Text>
          <Text style={styles.passportFootValue} numberOfLines={1}>
            {doc.validUntil || '—'}
          </Text>
        </View>
      </View>
      <View style={styles.passportMrz}>
        <MrzStrip
          lines={[
            `P<${doc.country}<${mrzHolder(doc.holderName ?? '')}`.padEnd(42, '<').slice(0, 42),
            `${doc.number ?? ''}${doc.country}<<<<<<<<<<<<`.padEnd(42, '<').slice(0, 42),
          ]}
        />
      </View>
    </LinearGradient>
  );
}

function VisaCard({ doc }: { doc: VisaDoc }) {
  const holder = mrzHolder(doc.note ?? '');
  const lines = [
    `V<${doc.country}<${(doc.category ?? '').replace(/\s/g, '')}<<<${holder}`.padEnd(44, '<').slice(0, 44),
    `${doc.number ?? ''}<<<<<<<<<<<<`.padEnd(44, '<').slice(0, 44),
  ];
  return (
    <View style={styles.visa}>
      <View style={styles.visaStripe} />
      <View style={styles.visaBody}>
        <View style={styles.visaHead}>
          <Text style={styles.visaFlag}>{flagEmoji(doc.country)}</Text>
          <Text style={styles.visaCountry} numberOfLines={1}>
            {countryName(doc.country) || doc.country}
          </Text>
          <Text style={styles.visaKind}>
            {doc.kind === 'stamp' ? 'STAMP' : 'VISA'} · {doc.entries ?? 'SINGLE'}
          </Text>
        </View>

        <View style={styles.visaGrid}>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>TYPE / CLASS</Text>
            <Text style={styles.visaValue}>{doc.category || '—'}</Text>
          </View>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>CONTROL NO.</Text>
            <Text style={styles.visaValue}>{doc.number || '—'}</Text>
          </View>
        </View>

        <View style={styles.visaGrid}>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>ISSUE DATE</Text>
            <Text style={styles.visaValue}>{doc.issueDate || '—'}</Text>
          </View>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>EXPIRATION</Text>
            <Text style={styles.visaValue}>{doc.expiryDate || '—'}</Text>
          </View>
        </View>

        {doc.note ? <Text style={styles.visaNote}>{doc.note}</Text> : null}

        <View style={styles.visaMrz}>
          <Text style={styles.visaMrzText} numberOfLines={1}>
            {lines[0]}
          </Text>
          <Text style={styles.visaMrzText} numberOfLines={1}>
            {lines[1]}
          </Text>
        </View>
      </View>
      <View style={styles.visaStampWrap}>
        <Stamp text={doc.kind === 'stamp' ? 'ENTRY' : 'VISA REF'} tone={colors.accentTeal} />
      </View>
    </View>
  );
}


export default function PassportScreen() {
  const router = useRouter();
  const { passports, visas, removePassport, removeVisa } = useApp();
  const [tab, setTab] = useState<Tab>('passport');
  const stamped = useMemo(() => visas.filter((v) => v.kind === 'stamp').length, [visas]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.stats}>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{passports.length}</Text>
            <Text style={styles.statLabel}>护照 / 证件</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{visas.length}</Text>
            <Text style={styles.statLabel}>签证</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{stamped}</Text>
            <Text style={styles.statLabel}>出入境章</Text>
          </View>
        </View>

        <View style={styles.tabs}>
          <Chips
            options={[
              { label: '我的护照', value: 'passport' as const },
              { label: '签证页', value: 'visa' as const },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>
            {tab === 'passport' ? 'My Passports' : 'Visa Collection Pages'}
          </Text>
          <Pressable
            onPress={() => router.push({ pathname: '/doc-edit', params: { tab } })}
            style={styles.addBtn}
          >
            <Ionicons name="add" size={15} color={colors.accent} />
            <Text style={styles.addBtnText}>{tab === 'passport' ? '添加护照' : '添加签证'}</Text>
          </Pressable>
        </View>

        {tab === 'passport' ? (
          passports.length > 0 ? (
            passports.map((doc) => (
              <View key={doc.id} style={styles.cardWrap}>
                <SwipeActions
                  onEdit={() =>
                    router.push({ pathname: '/doc-edit', params: { tab: 'passport', id: doc.id } })
                  }
                  onDelete={() => void removePassport(doc.id)}
                >
                  <PassportCard doc={doc} />
                </SwipeActions>
                {docStatusHint(checkPassport(doc)) ? (
                  <Text style={styles.cardHint}>⚠ {docStatusHint(checkPassport(doc))}</Text>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={styles.empty}>还没有护照记录，点右上角「添加护照」录入。</Text>
          )
        ) : visas.length > 0 ? (
          visas.map((doc) => (
            <View key={doc.id} style={styles.visaWrap}>
              <SwipeActions
                onEdit={() =>
                  router.push({ pathname: '/doc-edit', params: { tab: 'visa', id: doc.id } })
                }
                onDelete={() => void removeVisa(doc.id)}
              >
                <VisaCard doc={doc} />
              </SwipeActions>
              {docStatusHint(checkVisa(doc)) ? (
                <Text style={styles.cardHint}>⚠ {docStatusHint(checkVisa(doc))}</Text>
              ) : null}
            </View>
          ))
        ) : (
          <Text style={styles.empty}>还没有签证记录，点右上角「添加签证」录入。</Text>
        )}

        <Text style={styles.swipeHint}>向左滑动卡片，可编辑或删除</Text>
        <Text style={styles.disclaimer}>
          护照与签证信息仅保存在本机，不会上传；数据用于生成你的旅行证件页，请勿填写完整证件号等敏感信息。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  issues: {
    marginTop: 14, padding: 12, borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 5,
  },
  issuesTitle: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  issueError: { color: colors.bad, fontSize: 13, lineHeight: 18 },
  issueWarning: { color: colors.warn, fontSize: 13, lineHeight: 18 },
  compliant: { color: colors.ok, fontSize: 13, fontWeight: '700', marginTop: 14 },
  cardHint: { color: colors.warn, fontSize: 12.5, fontWeight: '600', marginTop: 6 },
  dateField: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 11,
  },
  dateFieldMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateFieldText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  datePlaceholder: { color: colors.textFaint, fontWeight: '400' },
  customInput: { marginTop: 8 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 14 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  editText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', padding: 20, paddingBottom: 40 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCell: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: 11, marginTop: 3 },
  tabs: { marginBottom: 14 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addBtnText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  form: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  formLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
  },
  error: { color: colors.bad, fontSize: 12, marginTop: 10 },
  saveBtn: {
    marginTop: 16,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
  cardWrap: { marginBottom: 16 },
  visaWrap: { marginBottom: 16 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteText: { color: colors.bad, fontSize: 12, fontWeight: '700' },
  empty: {
    color: colors.textFaint,
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 24,
    textAlign: 'center',
  },
  swipeHint: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 8 },
  disclaimer: { color: colors.textFaint, fontSize: 11, lineHeight: 17, marginTop: 8 },
  passport: {
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.cloud,
    overflow: 'hidden',
  },
  passportTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  passportFlag: { fontSize: 26 },
  passportCountry: { color: colors.paper, fontSize: 17, fontWeight: '700', marginTop: 14 },
  passportWord: {
    color: colors.gold,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 4,
    marginTop: 6,
  },
  passportMeta: { color: colors.cloud, fontSize: 12, marginTop: 6 },
  passportFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  passportFootRight: { alignItems: 'flex-end' },
  passportFootLabel: { color: colors.cloud, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  passportFootValue: { color: colors.paper, fontSize: 14, fontWeight: '700', marginTop: 3 },
  passportMrz: { marginTop: 12 },
  visa: {
    flexDirection: 'row',
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  visaStripe: { width: 14, backgroundColor: colors.gold },
  visaBody: { flex: 1, padding: 14 },
  visaHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  visaFlag: { fontSize: 20 },
  visaCountry: { color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 },
  visaKind: { color: colors.accent, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  visaGrid: { flexDirection: 'row', gap: 12, marginTop: 12 },
  visaField: { flex: 1 },
  visaLabel: { color: colors.accent, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  visaValue: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 3 },
  visaNote: { color: colors.textDim, fontSize: 12, marginTop: 10 },
  visaMrz: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 2,
  },
  visaMrzText: { color: colors.textDim, fontSize: 10, letterSpacing: 0.6, fontFamily: 'monospace' },
  visaStampWrap: { paddingRight: 12, paddingTop: 14 },
  stamp: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
    paddingHorizontal: 6,
  },
  stampTop: { fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  stampText: { fontSize: 8, fontWeight: '800', textAlign: 'center', marginTop: 2 },
});
