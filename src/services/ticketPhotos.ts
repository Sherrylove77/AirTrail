import { base64ToBytes } from './backup';

/**
 * 票根照片文件：选图复用 expo-document-picker，复制到 App 沙箱
 * document/ticket-photos/ 持久化；备份时读成 base64 内嵌、恢复时写回。
 * 原生模块全部动态 import 降级（与 backupFile 相同策略），旧包热更新不崩。
 */

const UNSUPPORTED = '当前 App 版本不支持照片文件，请先安装最新 APK';
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

function extFromName(name?: string | null, mime?: string | null): string {
  const fromName = name?.match(/\.([a-zA-Z0-9]{2,5})$/)?.[1]?.toLowerCase();
  if (fromName && ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName;
  }
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/heic' || mime === 'image/heif') return 'heic';
  return 'jpg';
}

export function mimeFromExt(ext: string): string {
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
    case 'heif':
      return 'image/heic';
    default:
      return 'image/jpeg';
  }
}

async function photoDir() {
  let FileSystem: typeof import('expo-file-system');
  try {
    FileSystem = await import('expo-file-system');
  } catch {
    throw new Error(UNSUPPORTED);
  }
  const dir = new FileSystem.Directory(FileSystem.Paths.document, 'ticket-photos');
  if (!dir.exists) dir.create({ intermediates: true });
  return { FileSystem, dir };
}

/** 选一张照片并复制进沙箱，返回持久 URI；用户取消返回 null */
export async function pickTicketPhoto(stubId: string): Promise<string | null> {
  let DocumentPicker: typeof import('expo-document-picker');
  try {
    DocumentPicker = await import('expo-document-picker');
  } catch {
    throw new Error(UNSUPPORTED);
  }
  const result = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  if (asset.size != null && asset.size > MAX_PHOTO_BYTES) {
    throw new Error('照片超过 12MB，请换一张小一点的');
  }
  const { FileSystem, dir } = await photoDir();
  const ext = extFromName(asset.name, asset.mimeType);
  const dest = new FileSystem.File(dir, `${stubId}-${Date.now()}.${ext}`);
  if (dest.exists) dest.delete();
  await new FileSystem.File(asset.uri).copy(dest);
  return dest.uri;
}

/** 读照片为 base64（备份内嵌用）；文件不存在/失败返回 null，不阻断备份 */
export async function readPhotoBase64(
  uri: string,
): Promise<{ base64: string; mime: string } | null> {
  try {
    const FileSystem = await import('expo-file-system');
    const file = new FileSystem.File(uri);
    if (!file.exists) return null;
    const base64 = await file.base64();
    if (!base64 || base64.length > 20 * 1024 * 1024) return null;
    const ext = extFromName(uri, null);
    return { base64, mime: mimeFromExt(ext) };
  } catch {
    return null;
  }
}

/** 恢复备份时把 base64 照片写回沙箱，返回新 URI；失败返回 undefined（票根保留、无照片） */
export async function writePhotoBase64(
  stubId: string,
  base64: string,
  mime?: string,
): Promise<string | undefined> {
  try {
    const { FileSystem, dir } = await photoDir();
    const ext = extFromName(null, mime);
    const dest = new FileSystem.File(dir, `${stubId}-restored.${ext}`);
    if (dest.exists) dest.delete();
    dest.create();
    await dest.write(base64ToBytes(base64));
    return dest.uri;
  } catch {
    return undefined;
  }
}

export async function deleteTicketPhoto(uri?: string): Promise<void> {
  if (!uri) return;
  try {
    const FileSystem = await import('expo-file-system');
    const file = new FileSystem.File(uri);
    if (file.exists) file.delete();
  } catch {
    // 删除失败不阻断票根删除
  }
}

/** 分享图 PNG 写到缓存并调起系统分享 */
export async function sharePngBase64(base64: string, fileName: string): Promise<void> {
  let FileSystem: typeof import('expo-file-system');
  let Sharing: typeof import('expo-sharing');
  try {
    FileSystem = await import('expo-file-system');
    Sharing = await import('expo-sharing');
  } catch {
    throw new Error(UNSUPPORTED);
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('当前设备不支持系统分享');
  }
  const file = new FileSystem.File(FileSystem.Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64ToBytes(base64));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'image/png',
    dialogTitle: '分享纪念票根',
    UTI: 'public.png',
  });
}
