import { defineConfig } from 'vite';
export default defineConfig({
  server: {
    port: 5182,
    host: '127.0.0.1',
    allowedHosts: ['cachyos-soyo.tail6d900.ts.net'],
  },
  base: './',
});
