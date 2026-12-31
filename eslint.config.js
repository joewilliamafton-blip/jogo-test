// Confere o que o empacotador não acusa: nome que não existe, variável sem uso, chave repetida, trecho inalcançável.
import globals from 'globals';

// Nomes que só existem na página de teste
const page = Object.fromEntries(['H', '__game', '__ui', '__save', '__run', '__frame', '__bus', '__RC', '__SP', '__I', '__B', '__U', '__SOM', '__AR', '__VEIC', '__NOTES', '__RK', '__FA', '__PL', '__ac', '__RAPIER', '__KIT', '__rig', '__CASA'].map((k) => [k, 'readonly']));

export default [
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser, __DEV__: 'readonly' } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-dupe-keys': 'error',
      'no-dupe-class-members': 'error',
      'no-unreachable': 'error',
      'no-const-assign': 'error',
      'no-redeclare': 'error',
      'no-self-assign': 'error',
    },
  },
  { files: ['tools/**', 'tests/**'], languageOptions: { globals: { ...globals.node, ...page } } },
];
