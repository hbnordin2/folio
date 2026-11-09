/**
 * Folio's architecture as rules. `archangel rules` prints each as a sentence; `archangel explain
 * <file>` shows which apply to a file. A rule that is wrong changes here, with its reason.
 */
import { defineConfig } from '@enhance-eng/archangel'

export default defineConfig({
  // Vitest names the screenshot folders after the test file; they hold no code.
  ignore: ['/*', '!/packages/', '!/apps/', 'dist/', 'coverage/', 'node_modules/', '__screenshots__/'],

  // A file belongs to the first part that matches it, so the narrow parts come first.
  parts: {
    'starter-kit': 'packages/core/src/extensions/starter-kit.ts',
    extension: [
      'packages/core/src/extensions/{name}.ts',
      'packages/core/src/extensions/{name}/**',
      '!packages/core/src/extensions/starter-kit.ts',
    ],
    core: ['packages/core/**', '!packages/core/src/extensions/**'],
    emoji: 'packages/emoji/**',
    math: 'packages/math/**',
    react: 'packages/react/**',
    ui: 'packages/ui/**',
    playground: 'apps/playground/**',
  },

  externals: {
    frameworks: ['react', 'react-dom', 'react/*', 'react-dom/*'],
    renderers: ['katex', 'katex/*'],
  },

  groups: {
    tests: 'packages/*/test/**',
    'tool-configs': 'packages/*/*.config.ts',
    'library-source': 'packages/*/src/**',
    'core-kernel': [
      'packages/core/src/definition/**',
      'packages/core/src/document/**',
      'packages/core/src/editor/**',
      'packages/core/src/extension/**',
      'packages/core/src/preview/**',
      'packages/core/src/suggestion/**',
      'packages/core/src/syntax/**',
    ],
    'core-helpers': 'packages/core/src/helpers/**',
    'core-public': ['packages/core/src/index.ts', 'packages/core/src/style.css'],
    'core-internals': { all: ['packages/core/src/**', { not: 'core-public' }] },
    'core-users': ['packages/emoji/**', 'packages/math/**', 'packages/react/**', 'packages/ui/**', 'apps/**'],
    'react-public': 'packages/react/src/index.ts',
    'react-internals': { all: ['packages/react/src/**', { not: 'react-public' }] },
    'react-users': ['packages/ui/**', 'apps/**'],
    'ui-users': 'apps/**',
    'ui-internals': { all: ['packages/ui/src/**', { not: ['packages/ui/src/index.ts', 'packages/ui/src/**/*.css'] }] },
    'built-in-extensions': 'packages/core/src/extensions/**',
  },

  rules: ({ rule, isolate }) => [
    rule('no-circular', {
      files: 'packages/**',
      noCycles: true,
      imports: 'runtime',
      because:
        'A runtime cycle means neither module can load, be tested or be replaced on its own. Type-only cycles erase and are allowed.',
      examples: {
        rejected: ['packages/core/src/a.ts imports packages/core/src/b.ts imports packages/core/src/a.ts'],
      },
    }),

    rule('core-through-its-entry', {
      files: 'core-users',
      mayNotImport: 'core-internals',
      because:
        'Other packages and the playground use core as its users do, through `@folio-editor/core`, so the public API is the only contract between them.',
      examples: {
        rejected: ['packages/math/src/index.ts imports packages/core/src/editor/editor.ts'],
      },
    }),

    rule('react-through-its-entry', {
      files: 'react-users',
      mayNotImport: 'react-internals',
      because:
        'The UI kit and the playground use the React binding through `@folio-editor/react`, as an app that copied the kit in would.',
      examples: {
        rejected: ['packages/ui/src/primitives/button.tsx imports packages/react/src/hooks.ts'],
      },
    }),

    rule('ui-through-its-entry', {
      files: 'ui-users',
      mayNotImport: 'ui-internals',
      because:
        'The playground renders the UI kit through `@folio-editor/ui`, so it shows the kit as its exports present it.',
      examples: {
        rejected: ['apps/playground/src/main.tsx imports packages/ui/src/primitives/button.tsx'],
      },
    }),

    rule('core-is-framework-free', {
      files: 'packages/core/src/**',
      mayNotImport: ['frameworks', 'renderers'],
      because:
        'Core is framework-agnostic and stays small: React lives in @folio-editor/react, KaTeX in @folio-editor/math.',
      examples: {
        rejected: [
          {
            'packages/core/src/a.ts': "import 'react'\n",
            'node_modules/react/package.json': '{"name":"react","main":"index.js"}',
            'node_modules/react/index.js': '',
          },
        ],
      },
    }),

    rule('kernel-knows-no-extension', {
      files: 'core-kernel',
      mayNotImport: ['built-in-extensions'],
      imports: 'runtime',
      because:
        'The editor, the extension system and the preview engine work for any extension. A built-in that the kernel needed would be one a user could not replace.',
      examples: {
        rejected: ['packages/core/src/editor/editor.ts imports packages/core/src/extensions/link.ts'],
      },
    }),

    rule('helpers-are-leaves', {
      files: 'core-helpers',
      mayOnlyImport: ['core-helpers', 'packages/core/src/editor/types.ts'],
      within: 'packages/core/src/**',
      because: 'Helpers are shared by every extension, so they may not depend on any one of them, or on the editor.',
      examples: {
        rejected: ['packages/core/src/helpers/syntax.ts imports packages/core/src/extensions/link.ts'],
      },
    }),

    isolate('extension', {
      name: 'extensions-do-not-import-each-other',
      because:
        'Each built-in extension can be left out of an editor, so none may depend on another. Shared grammar lives in src/syntax and shared code in src/helpers; only the starter kit combines extensions.',
      examples: {
        accepted: [
          'packages/core/src/extensions/table/table.ts imports packages/core/src/extensions/table/table-model.ts',
        ],
        rejected: ['packages/core/src/extensions/link.ts imports packages/core/src/extensions/heading.ts'],
      },
    }),

    rule('no-dev-dependency-in-source', {
      files: 'library-source',
      mayNotImport: { packages: ['*'] },
      dependency: 'dev',
      because:
        'Published code cannot import a package its users will not install. Move it to dependencies, or keep the import in tests and tools.',
      examples: {
        rejected: [
          {
            'packages/core/src/a.ts': "import fc from 'fast-check'\n",
            'packages/core/package.json': '{"devDependencies":{"fast-check":"*"}}',
          },
        ],
      },
    }),

    rule('file-names-are-kebab-case', {
      files: ['packages/*/src/**', 'packages/*/test/**', 'apps/*/src/**'],
      mustBeNamed: 'kebab-case',
      because: 'One naming style, so a file is found by guessing its name.',
      examples: {
        accepted: ['packages/core/src/drag-handle.ts'],
        rejected: ['packages/core/src/dragHandle.ts'],
      },
    }),

    rule('folder-names-are-kebab-case', {
      folders: ['packages/*/src/**', 'packages/*/test/**', 'apps/*/src/**'],
      mustBeNamed: 'kebab-case',
      because: 'One naming style for folders too.',
      examples: {
        accepted: ['packages/core/src/good-folder/a.ts'],
        rejected: ['packages/core/src/BadFolder/a.ts'],
      },
    }),
  ],
})
