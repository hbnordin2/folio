import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

// The playground runs against the packages' source, so a change shows without a build.
export default defineConfig({
  resolve: {
    alias: [
      { find: '@folio-editor/core/style.css', replacement: source('../../packages/core/src/style.css') },
      { find: '@folio-editor/math/style.css', replacement: source('../../packages/math/src/style.css') },
      { find: '@folio-editor/core', replacement: source('../../packages/core/src/index.ts') },
      { find: '@folio-editor/math', replacement: source('../../packages/math/src/index.ts') },
    ],
  },
})
