import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

// The playground runs against the packages' source, so a change shows without a build.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@folio-editor/core/style.css', replacement: source('../../packages/core/src/style.css') },
      { find: '@folio-editor/math/style.css', replacement: source('../../packages/math/src/style.css') },
      { find: '@folio-editor/ui/style.css', replacement: source('../../packages/ui/src/styles/ui.css') },
      {
        find: '@folio-editor/ui/simple-editor.css',
        replacement: source('../../packages/ui/src/templates/simple-editor/simple-editor.css'),
      },
      { find: '@folio-editor/core', replacement: source('../../packages/core/src/index.ts') },
      { find: '@folio-editor/emoji', replacement: source('../../packages/emoji/src/index.ts') },
      { find: '@folio-editor/math', replacement: source('../../packages/math/src/index.ts') },
      { find: '@folio-editor/react', replacement: source('../../packages/react/src/index.ts') },
      { find: '@folio-editor/ui', replacement: source('../../packages/ui/src/index.ts') },
    ],
  },
})
