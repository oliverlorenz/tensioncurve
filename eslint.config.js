// Typgestützte Regeln, vor allem gegen vergessene Versprechen. Solche Fehler haben den Speicher
// der App schon getroffen (Issue #32, #34, #68).
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import noOnlyTests from 'eslint-plugin-no-only-tests';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  {
    ignores: [
      'dist/',
      'android/',
      'coverage/',
      'test-results/',
      'playwright-report/',
      'node_modules/',
      'public/',
      'src/sw.template.js',
      'eslint.config.js',
      'svelte.config.js',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommendedTypeChecked,
  ...svelte.configs.recommended,
  // Formatierung macht Prettier (Issue #74).
  prettier,
  ...svelte.configs.prettier,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.svelte'],
      },
    },
    plugins: { 'no-only-tests': noOnlyTests },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/prefer-nullish-coalescing': 'error',
      '@typescript-eslint/no-unnecessary-condition': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-only-tests/no-only-tests': 'error',
      // Erst als Warnung: Manche `!` sind mit noUncheckedIndexedAccess berechtigt.
      '@typescript-eslint/strict-boolean-expressions': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  {
    // Attrappen für Capacitor sind async ohne await, damit sie wie das echte Plugin Versprechen liefern.
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    files: ['vite.config.ts', 'capacitor.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
);
