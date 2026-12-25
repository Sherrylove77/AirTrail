/**
 * 备份文件的系统分享与选取。
 * expo-file-system / expo-sharing / expo-document-picker 是原生模块，
 * 旧版二进制里不存在；这里全部动态 import 并优雅降级，
 * 这样 JS 热更新到旧包时只会提示安装新 APK，不会崩溃。
 */

const UNSUPPORTED_MESSAGE = '当前 App 版本不支持备份文件，请先安装最新 APK 再使用加密备份';

export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `airtrail-backup-${stamp}.airtrail-backup.json`;
}

/** 把加密备份文本写成文件并调起系统分享（可存到 Google Drive / OneDrive 等）。 */
export async function shareBackupFile(text: string, fileName: string): Promise<void> {
  let FileSystem: typeof import('expo-file-system');
  let Sharing: typeof import('expo-sharing');
  try {
    FileSystem = await import('expo-file-system');
    Sharing = await import('expo-sharing');
  } catch {
    throw new Error(UNSUPPORTED_MESSAGE);
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('当前设备不支持系统分享，无法导出备份文件');
  }
  const file = new FileSystem.File(FileSystem.Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: '保存 AirTrail 加密备份',
    UTI: 'public.json',
  });
}

/** 让用户选一个备份文件并读回文本；用户取消时返回 null。 */
export async function pickBackupFile(): Promise<string | null> {
  let DocumentPicker: typeof import('expo-document-picker');
  let FileSystem: typeof import('expo-file-system');
  try {
    DocumentPicker = await import('expo-document-picker');
    FileSystem = await import('expo-file-system');
  } catch {
    throw new Error(UNSUPPORTED_MESSAGE);
  }
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  if (asset.size != null && asset.size > 20 * 1024 * 1024) {
    throw new Error('所选文件过大，不像是 AirTrail 备份');
  }
  return new FileSystem.File(asset.uri).text();
}
