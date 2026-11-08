import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'browser',
  dts: true,
  sourcemap: true,
  copy: [
    { from: 'src/style.css', to: 'dist' },
    { from: 'src/style', to: 'dist' },
  ],
})
