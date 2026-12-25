import * as Clipboard from 'expo-clipboard';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '../../components/Brand';
import { EncryptedBackupSection } from '../../components/EncryptedBackup';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Chips, Section } from '../../components/Section';
import { getOpenSkyRemaining } from '../../services/live';
import { FREE_MONTHLY_QUOTA, useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

const REFRESH_OPTIONS = [
  { label: '关闭', value: 0 },
  { label: '智能分阶段', value: 15 },
  { label: '更省额度', value: 30 },
  { label: '最省额度', value: 60 },
];

const REMINDER_OPTIONS = [
  { label: '关闭', value: 0 },
  { label: '40 分钟', value: 40 },
  { label: '1 小时', value: 60 },
  { label: '2 小时', value: 120 },
  { label: '3 小时', value: 180 },
];

const SOURCE_OPTIONS = [
  { label: '真实 API', value: 'live' as const },
  { label: '演示数据', value: 'demo' as const },
];

export default function SettingsScreen() {
  const { settings, apiKey, quota, updateSettings, saveApiKey, exportTrips, importTrips } = useApp();
  const [keyInput, setKeyInput] = useState('');
  const [keyMessage, setKeyMessage] = useState<string | null>(null);
  const [exported, setExported] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [travelerName, setTravelerName] = useState(settings.travelerName);

  const openSkyRemaining = getOpenSkyRemaining();

  async function onSaveKey() {
    await saveApiKey(keyInput);
    setKeyInput('');
    setKeyMessage(keyInput.trim() ? '已保存' : '已清除，航班查询将暂停，直到重新填写');
  }

  async function onExport() {
    const json = exportTrips();
    setExported(json);
    try {
      await Clipboard.setStringAsync(json);
      setImportMessage(null);
    } catch {
      // 剪贴板不可用时，仍可在下方文本框里手动复制
    }
  }

  async function onImport() {
    try {
      const count = await importTrips(importText);
      setImportMessage(count > 0 ? `已导入 ${count} 条行程` : '没有可导入的新行程');
      if (count > 0) setImportText('');
    } catch (e) {
      setImportMessage(e instanceof Error ? e.message : '导入失败');
    }
  }

  const onCheckUpdate = async () => {
    if (__DEV__ || !Updates.isEnabled) {
      setUpdateMessage('当前为开发/未启用热更新的构建，无法检查更新');
      return;
    }
    try {
      setUpdateMessage('正在检查更新…');
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        setUpdateMessage('已是最新版本');
        return;
      }
      setUpdateMessage('发现新版本，正在下载…');
      await Updates.fetchUpdateAsync();
      setUpdateMessage('更新已下载，正在重启应用（数据保留）…');
      await Updates.reloadAsync();
    } catch {
      setUpdateMessage('检查更新失败，请确认网络后重试');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader eyebrow="PREFERENCES" title="设置" subtitle="数据源、提醒与备份" padded={false} />

        <Section title="数据源" accent={colors.accentTeal}>
          <Chips
            options={SOURCE_OPTIONS}
            value={settings.dataSource}
            onChange={(value) => void updateSettings({ dataSource: value })}
          />
          <Text style={styles.note}>
            真实 API 使用 aviationstack 查询航班状态；演示数据是内置的模拟航班，不消耗请求额度。
          </Text>
        </Section>

        <Section title="旅客信息" accent={colors.accentViolet}>
          <Text style={styles.note}>姓名会显示在登机牌与护照页上，只保存在本机。</Text>
          <TextInput
            value={travelerName}
            onChangeText={setTravelerName}
            onEndEditing={() => void updateSettings({ travelerName: travelerName.trim() })}
            placeholder="如 ZHANG SAN 或 张三"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="characters"
            style={styles.input}
          />
        </Section>

        <Section title="aviationstack API Key" accent={colors.accent}>
          <Text style={styles.status}>
            {apiKey ? `已配置（末四位 ${apiKey.slice(-4)}）` : '尚未配置'}
          </Text>
          <TextInput
            value={keyInput}
            onChangeText={setKeyInput}
            placeholder={apiKey ? '输入新 Key 可覆盖，留空保存即清除' : '粘贴你的 access_key'}
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={styles.input}
          />
          <View style={styles.row}>
            <Pressable onPress={() => void onSaveKey()} style={styles.button}>
              <Text style={styles.buttonText}>保存</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL('https://aviationstack.com/signup/free')}>
              <Text style={styles.link}>免费注册获取 Key ›</Text>
            </Pressable>
          </View>
          {keyMessage ? <Text style={styles.ok}>{keyMessage}</Text> : null}
          <Text style={styles.note}>
            每位用户使用自己的免费 Key，本月已用 {quota.count} / {FREE_MONTHLY_QUOTA} 次（免费版上限）。Key 只保存在本机，不会上传。
          </Text>
        </Section>

        <Section title="自动刷新" accent={colors.accentViolet}>
          <Chips
            options={REFRESH_OPTIONS}
            value={settings.autoRefreshMin}
            onChange={(value) => void updateSettings({ autoRefreshMin: value })}
          />
          <Text style={styles.note}>
            分阶段省额度：起飞前 6–2 小时每小时查一次，起飞前 2 小时每 30 分钟，飞行中每 15
            分钟，落地确认一次即停。「更省/最省额度」会拉长最短间隔。飞行中的航班会另外每 45
            秒更新一次位置（不消耗上面的额度）。下拉列表可手动刷新。
          </Text>
          <Text style={styles.note}>
            OpenSky 实时位置今日剩余额度：
            {openSkyRemaining == null ? '尚未查询' : `${openSkyRemaining} 次`}
          </Text>
        </Section>

        <Section title="新行程默认提醒" accent={colors.ok}>
          <Chips
            options={REMINDER_OPTIONS}
            value={settings.defaultReminderMin}
            onChange={(value) => void updateSettings({ defaultReminderMin: value })}
          />
          <Text style={styles.note}>添加行程时按此提前量安排本地通知，可在航班详情里逐条修改。</Text>
        </Section>

        <EncryptedBackupSection />

        <Section title="行程 JSON 导出/导入" accent={colors.info}>
          <Text style={styles.note}>
            明文 JSON，只含航班号、日期和提醒提前量（不含证件与完整快照），适合快速迁移行程列表；完整备份请用上面的加密备份。
          </Text>
          <View style={styles.row}>
            <Pressable onPress={() => void onExport()} style={styles.button}>
              <Text style={styles.buttonText}>导出到剪贴板</Text>
            </Pressable>
            <Pressable
              onPress={() => void onImport()}
              style={[styles.button, importText.trim() ? null : styles.buttonDisabled]}
            >
              <Text style={styles.buttonText}>导入</Text>
            </Pressable>
          </View>
          {exported ? (
            <TextInput value={exported} editable={false} multiline style={styles.area} />
          ) : null}
          <TextInput
            value={importText}
            onChangeText={setImportText}
            placeholder="把导出的 JSON 粘贴到这里，然后点导入"
            placeholderTextColor={colors.textFaint}
            multiline
            style={styles.area}
          />
          {importMessage ? <Text style={styles.ok}>{importMessage}</Text> : null}
        </Section>


        <Section title="应用更新" accent={colors.accentTeal}>
          <Text style={styles.note}>功能更新可热更新推送，重启后生效，不清除行程与证件数据。</Text>
          <Pressable onPress={() => void onCheckUpdate()} style={styles.button}>
            <Text style={styles.buttonText}>检查更新</Text>
          </Pressable>
          {updateMessage ? <Text style={styles.ok}>{updateMessage}</Text> : null}
        </Section>

        <Section title="关于" accent={colors.gold}>
          <View style={styles.aboutRow}>
            <BrandMark size={44} />
            <View>
              <Text style={styles.aboutName}>AirTrail 云迹</Text>
              <Text style={styles.aboutSlogan}>让每一次飞行都有迹可循</Text>
            </View>
          </View>
        </Section>

        <Section title="数据来源" accent={colors.textFaint}>
          <Text style={styles.note}>航班状态与计划：aviationstack</Text>
          <Text style={styles.note}>实时位置：adsb.lol、OpenSky Network</Text>
          <Text style={styles.note}>机场资料：OurAirports；天气：Open-Meteo</Text>
          <Text style={styles.note}>地图底图：Esri；地图组件：Leaflet；航司图标：Google Flights；机型示意图：Wikimedia Commons</Text>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32 },
  status: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 10 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
  },
  area: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textDim,
    fontSize: 12,
    minHeight: 84,
    marginTop: 10,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  link: { color: colors.info, fontSize: 14, fontWeight: '700' },
  ok: { color: colors.ok, fontSize: 13, marginTop: 8 },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 8 },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  aboutName: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: 1 },
  aboutSlogan: { color: colors.textDim, fontSize: 13, marginTop: 3, letterSpacing: 1 },
});
