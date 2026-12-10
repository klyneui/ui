// Shared ESLint flat config for every package in the monorepo.
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Free code (packages/core, packages/registry/free) is mirrored to a PUBLIC repo.
 * It must never import Pro code, or the mirror would break / leak.
 */
export const noProImports = {
  files: ['**/core/**/*.{ts,tsx}', '**/registry/free/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: [
              '**/pro/**',
              '@verdeui/registry/pro*',
              '@verdeui/core-pro',
              '@verdeui/core-pro/*',
            ],
            message: 'Free code must not import Pro code (it is mirrored to a public repo).',
          },
        ],
      },
    ],
  },
}

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/.source/**',
      '**/coverage/**',
      '**/public/r/**',
      '**/.wrangler/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  noProImports,
  prettier,
)
