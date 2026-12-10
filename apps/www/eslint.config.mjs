import config from '@verdeui/config/eslint'

export default [
  ...config,
  {
    ignores: [
      'dist/**',
      '.source/**',
      '.tanstack/**',
      'src/routeTree.gen.ts',
      'public/r/**',
      'registry/free/lib/importer/**', // generated copy of packages/core
      'registry/pro/lib/importer-xlsx/**', // generated copy of packages/core-pro
    ],
  },
  {
    // Everything except registry/pro is mirrored to the PUBLIC repo,
    // so it must never import Pro code.
    files: ['src/**', 'components/**', 'lib/**', 'registry/free/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/registry/pro/**',
                '@/registry/pro/**',
                '@verdeui/core-pro',
                '@verdeui/core-pro/*',
              ],
              message: 'Public code must not import Pro code (it is mirrored to a public repo).',
            },
          ],
        },
      ],
    },
  },
]
