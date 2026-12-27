import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const NO_EFFECTS = 'React only draws here. Put loops, listeners and saving in app, input, view or audio.';
const EFFECTS = ['useEffect', 'useLayoutEffect', 'useInsertionEffect'];

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'scorecard', 'public'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommendedTypeChecked],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      'no-restricted-imports': ['error', { paths: [{ name: 'react', importNames: EFFECTS, message: NO_EFFECTS }] }],
      'no-restricted-properties': ['error', ...EFFECTS.map((property) => ({ object: 'React', property, message: NO_EFFECTS }))],
    },
  },
);
