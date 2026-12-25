// 把 aviationstack API Key 用 AES-256-GCM 加密后写入 src/config/aviationstackKey.ts。
// 用法：
//   node scripts/seal-key.mjs                          按提示粘贴 API Key 后回车
//   AVIATIONSTACK_KEY=你的Key node scripts/seal-key.mjs  从环境变量读取（不会回显）
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'src', 'config', 'aviationstackKey.ts');

async function readKey() {
  const fromEnv = process.env.AVIATIONSTACK_KEY?.trim();
  if (fromEnv) return fromEnv;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((resolve) =>
    rl.question('粘贴 aviationstack API Key 后回车：', resolve),
  );
  rl.close();
  return answer.trim();
}

const apiKey = await readKey();
if (!apiKey) {
  console.error('没有输入 Key');
  process.exit(1);
}

// 与 expo-crypto 的 AESSealedData 默认格式一致：IV(12 字节) ‖ 密文 ‖ GCM 标签(16 字节)
const aesKey = randomBytes(32);
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', aesKey, iv);
const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()]);
const tag = cipher.getAuthTag();
const combined = Buffer.concat([iv, ciphertext, tag]).toString('base64');
const fingerprint = createHash('sha256').update(apiKey).digest('hex').slice(0, 8);

const file = `// 由 scripts/seal-key.mjs 生成，请勿手改。
// 这里是 aviationstack API Key 的 AES-256-GCM 密文，源码中不出现明文 Key。
// App 首次启动时解密，并把明文 Key 存入系统安全存储（Keychain / Keystore）。
// 更换 Key：node scripts/seal-key.mjs
export const SEALED_API_KEY = '${combined}';
export const KEY_MATERIAL_HEX = '${aesKey.toString('hex')}';
`;

writeFileSync(outFile, file, 'utf8');
console.log(`已写入 ${outFile}`);
console.log(`Key 指纹（SHA-256 前 8 位）：${fingerprint}`);
