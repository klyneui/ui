import nextVitals from 'eslint-config-next/core-web-vitals'
import { defineConfig, globalIgnores } from 'eslint/config'

const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    '.source/**',
    'public/r/**',
    'registry/free/lib/importer/**', // generated copy of packages/core
  ]),
  {
    // Everything except registry/pro is mirrored to the PUBLIC repo,
    // so it must never import Pro code.
    files: ['app/**', 'components/**', 'lib/**', 'registry/free/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/registry/pro/**', '@/registry/pro/**'],
              message: 'Public code must not import Pro code (it is mirrored to a public repo).',
            },
          ],
        },
      ],
    },
  },
])

export default eslintConfig
