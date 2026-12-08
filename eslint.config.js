import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import liveCountName from './eslint-rules/live-count-name.js';

/** Forbids imports that would point outwards from a layer. */
function layer(files, forbidden) {
  return [
    {
      files: [files],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { group: forbidden, message: 'This import crosses a layer boundary (ADR-001).' },
            ],
          },
        ],
      },
    },
  ];
}

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/src/generated/**',
      '**/storybook-static/**',
      '**/playwright-report/**',
      // Run artifacts of the agent pipeline: git-ignored, never shipped (REGULATION).
      '.runs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      // NFR-QA-01: no `any` in source code.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // NFR-ARCH-01: dependencies point inwards only (ADR-001). Each package may import
  // only the layers beneath it; apps never import each other.
  ...layer('packages/domain/**/*.ts', [
    'vue',
    'pinia',
    'vue-router',
    '@nestjs/*',
    '@prisma/*',
    'socket.io*',
    '@encore/*',
  ]),
  // ADR-005: locales and formatting only; it knows nothing about Encore's packages.
  ...layer('packages/i18n/**/*.ts', [
    'pinia',
    'vue-router',
    '@nestjs/*',
    '@prisma/*',
    'socket.io*',
    '@encore/*',
  ]),
  ...layer('packages/contracts/**/*.ts', [
    'vue*',
    'pinia',
    '@nestjs/*',
    '@encore/client',
    '@encore/ui',
  ]),
  ...layer('packages/ui/**/*.{ts,vue}', ['pinia', 'vue-router', 'socket.io*', '@encore/client']),
  ...layer('packages/client/**/*.ts', ['@encore/ui', '@nestjs/*']),
  ...layer('apps/api/**/*.ts', ['vue*', 'pinia', '@encore/client', '@encore/ui']),
  ...layer('apps/web/**/*.{ts,vue}', [
    '@nestjs/*',
    '@prisma/*',
    '**/apps/admin/**',
    '**/apps/api/**',
  ]),
  ...layer('apps/admin/**/*.{ts,vue}', [
    '@nestjs/*',
    '@prisma/*',
    '**/apps/web/**',
    '**/apps/api/**',
  ]),
  // REGULATION rule 5: checks born from corrections (docs/agents/CHECKS.md).
  {
    files: ['apps/**/*.vue', 'packages/ui/**/*.vue'],
    plugins: { encore: { rules: { 'live-count-name': liveCountName } } },
    rules: { 'encore/live-count-name': 'error' },
  },
  {
    // Nest dependency injection reads constructor parameter types at runtime.
    files: ['apps/api/**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
  prettier,
);
