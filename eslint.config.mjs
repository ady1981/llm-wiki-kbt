import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'node_modules/**',
      'temp/**',
      '.idea/**',
      '.opencode/**',
      'reviews/**',
    ],
  },
  {
    files: ['lib/**/*.mjs', 'demo/browser/**'],
    languageOptions: {
      globals: {
        ...globals.browser,
        vis: 'readonly',
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-restricted-imports': ['error', { patterns: ['node:*'] }],
    },
  },
  {
    files: ['lib/node-file-source.mjs'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['demo/browser/build-manifest.mjs'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['demo/browser/server.mjs', 'scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['etc/**/*.mjs', 'test/**/*.mjs', 'wikis/**/generated/overview-viz/generate-graph.mjs', 'eslint.config.mjs'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    files: ['test/purity.test.mjs'],
    rules: {
      'no-new-func': 'off',
    },
  },
];
