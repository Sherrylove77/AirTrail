import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppContext';
import { colors, radius, shadow } from '../theme';
import { BrandMark } from './Brand';

/**
 * 首次引导：无 API Key 且非演示模式时全屏显示一次。
 * AirTrail 不内置 Key，每位用户自备免费 aviationstack Key；
 * 可跳过先手动录入航班，或切到演示数据看效果，之后在设置里补填。
 */
export function FirstRunGuide() {
  const { ready, apiKey, settings, onboardingDone, saveApiKey, completeOnboarding, updateSettings } =
    useApp();
  const insets = useSafeAreaInsets();
  const [keyInput, setKeyInput] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!ready || apiKey || settings.dataSource === 'demo' || onboardingDone) return null;

  async function onSave() {
    const value = keyInput.trim();
    if (!value) {
      setMessage('请先粘贴你的 access_key，或选择跳过');
      return;
    }
    setSaving(true);
    try {
      await saveApiKey(value);
      await completeOnboarding();
    } finally {
      setSaving(false);
    }
  }

  async function onDemo() {
    await updateSettings({ dataSource: 'demo' });
    await completeOnboarding();
  }

  return (
    <View style={[styles.overlay, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.brandRow}>
              <BrandMark size={56} />
              <View>
                <Text style={styles.appName}>AirTrail 云迹</Text>
                <Text style={styles.slogan}>让每一次飞行都有迹可循</Text>
              </View>
            </View>

            <Text style={styles.title}>先准备一把自己的钥匙</Text>
            <Text style={styles.body}>
              航班实时数据来自 aviationstack，需要你自己的免费 API Key（每月 100
              次查询额度，分阶段刷新下足够日常使用）。Key 只保存在你的手机上，不会上传。
            </Text>
            <Text style={styles.step}>1. 点下方链接免费注册 aviationstack</Text>
            <Text style={styles.step}>2. 在账号页复制你的 access_key</Text>
            <Text style={styles.step}>3. 粘贴到这里保存，即可查询与追踪航班</Text>

            <Pressable
              onPress={() => void Linking.openURL('https://aviationstack.com/signup/free')}
              style={styles.linkButton}
            >
              <Text style={styles.linkText}>免费注册获取 Key ›</Text>
            </Pressable>

            <TextInput
              value={keyInput}
              onChangeText={setKeyInput}
              placeholder="粘贴你的 access_key"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
            {message ? <Text style={styles.warn}>{message}</Text> : null}

            <Pressable
              onPress={() => void onSave()}
              disabled={saving}
              style={[styles.primaryButton, saving ? styles.disabled : null]}
            >
              <Text style={styles.primaryText}>{saving ? '保存中…' : '保存并开始'}</Text>
            </Pressable>

            <View style={styles.skipRow}>
              <Pressable onPress={() => void completeOnboarding()} style={styles.skipButton}>
                <Text style={styles.skipText}>跳过，先手动录入</Text>
              </Pressable>
              <Pressable onPress={() => void onDemo()} style={styles.skipButton}>
                <Text style={styles.skipText}>先看演示数据</Text>
              </Pressable>
            </View>
            <Text style={styles.note}>
              跳过也不影响手动录入航班、足迹与证件功能；之后随时可在「设置」里补填 Key。
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    zIndex: 100,
  },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    ...shadow.card,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  appName: { color: colors.primary, fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  slogan: { color: colors.accent, fontSize: 13, fontWeight: '600', marginTop: 2 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  body: { color: colors.textDim, fontSize: 14, lineHeight: 21, marginBottom: 12 },
  step: { color: colors.text, fontSize: 14, lineHeight: 22 },
  linkButton: { alignSelf: 'flex-start', marginTop: 10, marginBottom: 14 },
  linkText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
  },
  warn: { color: colors.bad, fontSize: 13, marginTop: 8 },
  primaryButton: {
    marginTop: 16,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryText: { color: colors.paper, fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  skipRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, gap: 12 },
  skipButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  skipText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 14 },
});
