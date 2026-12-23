import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'node_modules/**',
      '_test_dest_check/**',
      'gulpfile.js',
      'eslint.config.js'
    ]
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jquery,
        google: 'readonly'
      }
    },
    rules: {
      curly: 'error',
      eqeqeq: 'error',
      indent: ['error', 2],
      'new-cap': 'error',
      'no-caller': 'error',
      quotes: ['error', 'single'],
      'no-undef': 'error',
      'no-unused-vars': ['error', { vars: 'all', args: 'none' }],
      strict: ['error', 'function'],
      'no-trailing-spaces': 'error',
      'wrap-iife': ['error', 'outside'],
      complexity: ['warn', 10]
    }
  }
];
