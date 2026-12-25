import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      {
        // 平台模块 secureStore 由 Metro 按后缀解析，测试里用 Web 实现（走 AsyncStorage，可 mock）
        find: /^(\.\.?\/)+(services\/)?secureStore$/,
        replacement: fileURLToPath(new URL('./src/services/secureStore.web.ts', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
