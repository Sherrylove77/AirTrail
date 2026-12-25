/**
 * 内置 aviationstack API Key 的模板。
 *
 * 真正的 aviationstackKey.ts 含加密后的 Key 材料，已被 .gitignore 排除，
 * 不会进入 Git 仓库。新克隆项目后，把本文件复制为 aviationstackKey.ts，
 * 并填入用 expo-crypto AES 加密后的 Key 材料（KEY_MATERIAL_HEX 为十六进制密钥，
 * SEALED_API_KEY 为加密后的密文）；留空则 App 只使用用户在设置里填写的 Key。
 */
export const KEY_MATERIAL_HEX = '';
export const SEALED_API_KEY = '';
