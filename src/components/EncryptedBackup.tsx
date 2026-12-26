import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  MIN_BACKUP_PASSWORD_LENGTH,
  decryptBackup,
  summarizeBackup,
  type BackupPayload,
  type RestoreMode,
} from '../services/backup';
import { backupFileName, pickBackupFile, shareBackupFile } from '../services/backupFile';
import { useApp } from '../state/AppContext';
import { colors, radius } from '../theme';
import { Chips, Section } from './Section';

const STUB_OPTIONS = [
  { label: '包含票根册', value: 'yes' as const },
  { label: '不包含票根册', value: 'no' as const },
];

const DOC_OPTIONS = [
  { label: '不包含证件', value: 'no' as const },
  { label: '包含护照/签证', value: 'yes' as const },
];

const MODE_OPTIONS = [
  { label: '合并（保留本机数据）', value: 'merge' as const },
  { label: '覆盖（替换行程）', value: 'overwrite' as const },
];

function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 设置页「加密备份」区：导出加密文件存到自己的云盘，选文件+输密码恢复。 */
export function EncryptedBackupSection() {
  const { now, lastBackupAt, createEncryptedBackup, markBackupCompleted, restoreBackup } = useApp();

  const [includeDocs, setIncludeDocs] = useState<'no' | 'yes'>('no');
  const [includeStubs, setIncludeStubs] = useState<'no' | 'yes'>('yes');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [pendingText, setPendingText] = useState<string | null>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [preview, setPreview] = useState<BackupPayload | null>(null);
  const [mode, setMode] = useState<RestoreMode>('merge');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const staleBackup =
    lastBackupAt == null || now - lastBackupAt > 30 * 24 * 3600000;

  async function onExport() {
    setExportMessage(null);
    setExportError(null);
    if (password.length < MIN_BACKUP_PASSWORD_LENGTH) {
      setExportError(`备份密码至少 ${MIN_BACKUP_PASSWORD_LENGTH} 位`);
      return;
    }
    if (password !== passwordConfirm) {
      setExportError('两次输入的密码不一致');
      return;
    }
    setExporting(true);
    try {
      const text = await createEncryptedBackup(
        password,
        includeDocs === 'yes',
        includeStubs === 'yes',
      );
      await shareBackupFile(text, backupFileName(new Date()));
      await markBackupCompleted();
      setPassword('');
      setPasswordConfirm('');
      setExportMessage(
        `加密备份已生成（${includeDocs === 'yes' ? '含护照/签证' : '不含证件'}，${
          includeStubs === 'yes' ? '含票根册及照片' : '不含票根册'
        }）。请确认已保存到你的云盘，并牢记密码。`,
      );
    } catch (e) {
      setExportError(e instanceof Error ? e.message : '导出备份失败');
    } finally {
      setExporting(false);
    }
  }

  async function onPickFile() {
    setRestoreMessage(null);
    setRestoreError(null);
    setPreview(null);
    setConfirmOverwrite(false);
    try {
      const text = await pickBackupFile();
      if (text == null) return;
      setPendingText(text);
      setRestoreMessage('已选择备份文件，输入备份密码后点「解密并预览」。');
    } catch (e) {
      setRestoreError(e instanceof Error ? e.message : '读取备份文件失败');
    }
  }

  async function onPreview() {
    if (!pendingText) return;
    setRestoreMessage(null);
    setRestoreError(null);
    setRestoring(true);
    try {
      const payload = await decryptBackup(pendingText, restorePassword);
      setPreview(payload);
      setConfirmOverwrite(false);
    } catch (e) {
      setPreview(null);
      setRestoreError(e instanceof Error ? e.message : '解密失败');
    } finally {
      setRestoring(false);
    }
  }

  async function onRestore() {
    if (!preview) return;
    if (mode === 'overwrite' && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    setRestoreMessage(null);
    setRestoreError(null);
    setRestoring(true);
    try {
      const result = await restoreBackup(preview, mode);
      setPreview(null);
      setPendingText(null);
      setRestorePassword('');
      setConfirmOverwrite(false);
      setRestoreMessage(
        mode === 'overwrite'
          ? `恢复完成：行程已替换为备份中的 ${result.addedTrips} 条` +
              (preview.documents ? `，证件 ${result.addedDocuments} 份已替换` : '，本机证件保留') +
              (preview.ticketStubs
                ? `，票根 ${result.addedTicketStubs} 张已替换`
                : '，本机票根保留') +
              (preview.trainTrips
                ? `，动车记录 ${result.addedTrainTrips} 条已替换。`
                : '，本机动车记录保留。')
          : `合并完成：新增行程 ${result.addedTrips} 条（跳过重复 ${result.skippedTrips} 条）` +
              (preview.documents ? `，新增证件 ${result.addedDocuments} 份` : '') +
              (preview.ticketStubs ? `，新增票根 ${result.addedTicketStubs} 张` : '') +
              (preview.trainTrips ? `，新增动车记录 ${result.addedTrainTrips} 条。` : '。'),
      );
    } catch (e) {
      setRestoreError(e instanceof Error ? e.message : '恢复失败');
    } finally {
      setRestoring(false);
    }
  }

  const summary = preview ? summarizeBackup(preview) : null;

  return (
    <Section title="加密备份" accent={colors.accentTeal}>
      <Text style={styles.status}>
        {lastBackupAt ? `上次备份：${formatDateTime(lastBackupAt)}` : '尚未备份过'}
      </Text>
      {staleBackup ? (
        <Text style={styles.warn}>
          {lastBackupAt
            ? '已经超过 30 天没备份了，建议现在导出一份存到你的云盘。'
            : '建议现在导出一份加密备份存到你的云盘，换机或重装时可恢复。'}
        </Text>
      ) : null}
      <Text style={styles.note}>
        备份包含全部行程、动车记录、设置和票根册（含照片，可勾选排除），用你设置的密码加密后生成文件，可保存到 Google
        Drive、OneDrive 等自己的云盘。API Key 不会写入备份。密码忘了无法恢复，任何人也帮不了，请牢记或存入密码管理器。
      </Text>

      <Chips options={STUB_OPTIONS} value={includeStubs} onChange={setIncludeStubs} />
      <View style={styles.chipsGap} />
      <Chips options={DOC_OPTIONS} value={includeDocs} onChange={setIncludeDocs} />
      {includeDocs === 'yes' ? (
        <Text style={styles.warn}>
          ⚠ 本次备份将包含护照/签证号码等敏感信息（已加密）。请只存放在你信任的云盘，不要把文件和密码一起发给任何人。
        </Text>
      ) : (
        <Text style={styles.note}>默认不包含护照/签证；换机迁移证件时再勾选包含。</Text>
      )}

      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder={`设置备份密码（至少 ${MIN_BACKUP_PASSWORD_LENGTH} 位）`}
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        style={styles.input}
      />
      <TextInput
        value={passwordConfirm}
        onChangeText={setPasswordConfirm}
        placeholder="再次输入备份密码"
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        style={styles.input}
      />
      <View style={styles.row}>
        <Pressable
          onPress={() => void onExport()}
          disabled={exporting}
          style={[styles.button, exporting ? styles.buttonDisabled : null]}
        >
          <Text style={styles.buttonText}>{exporting ? '正在加密…' : '导出加密备份'}</Text>
        </Pressable>
      </View>
      {exportMessage ? <Text style={styles.ok}>{exportMessage}</Text> : null}
      {exportError ? <Text style={styles.error}>{exportError}</Text> : null}

      <View style={styles.divider} />
      <Text style={styles.subTitle}>从备份恢复</Text>
      <View style={styles.row}>
        <Pressable onPress={() => void onPickFile()} style={styles.button}>
          <Text style={styles.buttonText}>选择备份文件</Text>
        </Pressable>
      </View>
      {pendingText ? (
        <>
          <TextInput
            value={restorePassword}
            onChangeText={setRestorePassword}
            placeholder="输入备份密码"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={styles.input}
          />
          <View style={styles.row}>
            <Pressable
              onPress={() => void onPreview()}
              disabled={restoring || !restorePassword}
              style={[
                styles.button,
                restoring || !restorePassword ? styles.buttonDisabled : null,
              ]}
            >
              <Text style={styles.buttonText}>{restoring ? '正在解密…' : '解密并预览'}</Text>
            </Pressable>
          </View>
        </>
      ) : null}

      {summary && preview ? (
        <>
          <Text style={styles.status}>
            备份日期：{formatDateTime(summary.createdAt)} · 行程 {summary.tripCount} 条 ·{' '}
            {summary.includesDocuments
              ? `含证件：护照 ${summary.passportCount} 份、签证 ${summary.visaCount} 份`
              : '不含证件（恢复时保留本机证件）'}
            {' · '}
            {summary.includesTicketStubs
              ? `含票根 ${summary.ticketStubCount} 张`
              : '不含票根册（恢复时保留本机票根）'}
            {' · '}
            {summary.includesTrainTrips
              ? `含动车记录 ${summary.trainTripCount} 条`
              : '不含动车记录（恢复时保留本机记录）'}
          </Text>
          <Chips
            options={MODE_OPTIONS}
            value={mode}
            onChange={(value) => {
              setMode(value);
              setConfirmOverwrite(false);
            }}
          />
          <Text style={styles.note}>
            {mode === 'merge'
              ? '合并会保留本机现有行程与证件，只补入备份中没有的（按航班+日期、证件 id 去重）；设置采用备份中的设置。'
              : '覆盖会用备份行程整体替换本机行程' +
                (summary.includesDocuments ? '和证件' : '（证件保留）') +
                '，本机独有的数据将被删除且无法撤销。'}
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => void onRestore()}
              disabled={restoring}
              style={[
                styles.button,
                mode === 'overwrite' ? styles.buttonDanger : null,
                restoring ? styles.buttonDisabled : null,
              ]}
            >
              <Text
                style={[styles.buttonText, mode === 'overwrite' ? styles.buttonTextDanger : null]}
              >
                {restoring
                  ? '正在恢复…'
                  : mode === 'overwrite'
                    ? confirmOverwrite
                      ? '确认覆盖恢复（不可撤销）'
                      : '覆盖恢复…'
                    : '合并恢复'}
              </Text>
            </Pressable>
          </View>
        </>
      ) : null}
      {restoreMessage ? <Text style={styles.ok}>{restoreMessage}</Text> : null}
      {restoreError ? <Text style={styles.error}>{restoreError}</Text> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  chipsGap: { height: 10 },
  status: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 6, marginTop: 8 },
  subTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 4 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
    marginTop: 10,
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
  buttonDanger: { borderColor: colors.bad },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  buttonTextDanger: { color: colors.bad },
  ok: { color: colors.ok, fontSize: 13, lineHeight: 19, marginTop: 8 },
  error: { color: colors.bad, fontSize: 13, lineHeight: 19, marginTop: 8 },
  warn: { color: colors.warn, fontSize: 12, lineHeight: 18, marginTop: 8 },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 8, marginBottom: 8 },
  divider: {
    height: 1,
    backgroundColor: colors.borderSoft,
    marginTop: 16,
    marginBottom: 12,
  },
});
