import js from '@eslint/js';
import ts from 'typescript-eslint';
import next from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier/flat';
export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/next-env.d.ts',
    ],
  },
  ...[js.configs.recommended, ...ts.configs.recommended].map((config) => ({
    ...config,
    files: ['**/*.{ts,tsx}'],
  })),
  ...next.map((config) => ({
    ...config,
    files: ['apps/web/src/**/*.{ts,tsx}'],
    settings: { ...config.settings, next: { rootDir: 'apps/web' } },
  })),
  prettier,
];
