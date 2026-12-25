const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

// Machine-checked parts of docs/rules/expo.md.
const stateHooks = '/^use(State|Effect|LayoutEffect|Reducer|Query|Mutation|FocusEffect|Memo|Callback)$/';
const noRenderHelpers = [
  { selector: 'FunctionDeclaration[id.name=/^render[A-Z]/]', message: 'No render helpers: make a component in its own file.' },
  { selector: 'VariableDeclarator[id.name=/^render(?!Item$)[A-Z]/]', message: 'No render helpers: make a component in its own file.' },
];
const noStateInViews = [`CallExpression[callee.name=${stateHooks}]`, `CallExpression[callee.property.name=${stateHooks}]`].map(
  (selector) => ({ selector, message: 'Views only render: move this into a useX hook in src/hooks.' }),
);

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', 'docs/*', '.claude/*'] },
  {
    files: ['src/**/*.tsx'],
    rules: {
      'react/no-multi-comp': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-syntax': ['error', ...noRenderHelpers],
    },
  },
  {
    files: ['src/app/**/*.tsx', 'src/components/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...noRenderHelpers, ...noStateInViews] },
  },
]);
