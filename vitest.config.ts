import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Fora do runtime da Cloudflare, os sockets do SMTP são os do Node.
  resolve: { alias: { 'cloudflare:sockets': new URL('./test/helpers/sockets.ts', import.meta.url).pathname } },
  test: {
    include: ['test/unit/**/*.test.ts', 'test/integration/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
