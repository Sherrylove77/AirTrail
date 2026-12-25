import { AESEncryptionKey, AESSealedData, aesDecryptAsync } from 'expo-crypto';
import { KEY_MATERIAL_HEX, SEALED_API_KEY } from '../config/aviationstackKey';

/** 解密内置的 aviationstack API Key；失败时返回空字符串 */
export async function decryptBuiltinApiKey(): Promise<string> {
  try {
    const key = await AESEncryptionKey.import(KEY_MATERIAL_HEX, 'hex');
    const sealed = AESSealedData.fromCombined(SEALED_API_KEY);
    const plain = await aesDecryptAsync(sealed, key, { output: 'base64' });
    if (typeof plain === 'string') return atob(plain);
    return new TextDecoder().decode(plain);
  } catch {
    return '';
  }
}
