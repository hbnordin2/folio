import { fileURLToPath } from 'node:url'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

// Tests run against each package's source, so they never depend on a stale build.
const alias = [
  { find: '@folio-editor/core/style.css', replacement: source('packages/core/src/style.css') },
  { find: '@folio-editor/core', replacement: source('packages/core/src/index.ts') },
  { find: '@folio-editor/emoji', replacement: source('packages/emoji/src/index.ts') },
  { find: '@folio-editor/math', replacement: source('packages/math/src/index.ts') },
  { find: '@folio-editor/react', replacement: source('packages/react/src/index.ts') },
  { find: '@folio-editor/ui/style.css', replacement: source('packages/ui/src/styles/ui.css') },
  { find: '@folio-editor/ui', replacement: source('packages/ui/src/index.ts') },
]

export default defineConfig({
  resolve: { alias },
  test: {
    // A deadline for every test and hook, so a hung test fails instead of stalling CI.
    testTimeout: 10_000,
    hookTimeout: 10_000,
    // A poll waits for what it checks until just before the test's own deadline, never a fixed second.
    expect: { poll: { timeout: 9000 } },
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['packages/*/test/**/*.unit.test.ts'],
          testTimeout: 10_000,
          hookTimeout: 10_000,
        },
      },
      {
        resolve: { alias },
        // Listed up front: discovering a dependency mid-run makes Vite reload the page and drop tests.
        optimizeDeps: {
          include: [
            'react',
            'react/jsx-dev-runtime',
            'react-dom',
            'react-dom/client',
            'vitest-browser-react',
            'lucide-react',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-popover',
            '@radix-ui/react-tooltip',
            '@floating-ui/react',
            'katex',
            'fast-check',
            '@floating-ui/dom',
            '@lezer/markdown',
            '@codemirror/lang-markdown',
          ],
        },
        test: {
          name: 'browser',
          include: ['packages/*/test/**/*.browser.test.{ts,tsx}'],
          testTimeout: 10_000,
          hookTimeout: 10_000,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            // A desktop viewport, so layout and screenshot tests see the editor at full width.
            viewport: { width: 1280, height: 900 },
            screenshotFailures: false,
          },
        },
      },
    ],
  },
})
