import babelParser from '@babel/eslint-parser';
import js from '@eslint/js';
import lit from 'eslint-plugin-lit';
import litA11y from 'eslint-plugin-lit-a11y';
import globals from 'globals';

// Published files must name the file they import, or Node-style type resolution fails.
const extensionlessPath = '/^\\.\\.?(?=\\/|$)(?!.*\\.(js|mjs|css|json|html|md)(\\?\\w+)?$)/';
const noExtensionlessImports = [
  'ImportDeclaration',
  'ExportNamedDeclaration',
  'ExportAllDeclaration',
  'ImportExpression',
  'TSImportType',
].map((node) => ({
  selector: `${node} > Literal[value=${extensionlessPath}]`,
  message: 'Give relative imports their file extension (.js).',
}));

const noAny = { selector: 'TSAnyKeyword', message: 'Do not use any.' };

// A strict Content Security Policy blocks every style attribute a template writes.
const styleAttributes = {
  create: (context) => ({
    TemplateLiteral({ quasis, expressions }) {
      quasis.forEach((quasi, index) => {
        const [, value] = /\sstyle=(["']?[^\s>]*)/.exec(quasi.value.raw) ?? [];
        if (value === undefined) return;
        const isDirective = value === '' && expressions[index]?.callee?.name === 'inlineStyle';
        if (!isDirective) context.report({ node: quasi, message: 'Use style=${inlineStyle({ … })}, or a class.' });
      });
    },
  }),
};

// Safari before 27.3 knows only the prefixed property. Without it, holding a control selects its text.
const userSelectPrefix = {
  create: (context) => ({
    TemplateElement(node) {
      if (/(?<!-webkit-user-select: [\w-]+;\s*)(?<!-)user-select:/.test(node.value.raw)) {
        context.report({ node, message: 'Put -webkit-user-select, with the same value, on the line before user-select.' });
      }
    },
  }),
};

export default [
  { ignores: ['dist/', 'storybook-static/', 'coverage/', 'node_modules/'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          parserOpts: { plugins: ['typescript', 'decorators'] },
        },
      },
      globals: globals.browser,
    },
    rules: {
      // The compiler checks these with type information; the parser here has none.
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
      'no-useless-assignment': 'off',
      'no-restricted-syntax': ['error', noAny],
    },
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', noAny, ...noExtensionlessImports],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lit/decorators.js',
              importNames: ['customElement'],
              message: 'Import it from _internal/define.js, and call defineElements() after the last class.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['**/*.{test,stories,demo}.ts'],
    plugins: { local: { rules: { 'style-attributes': styleAttributes, 'user-select-prefix': userSelectPrefix } } },
    rules: { 'local/style-attributes': 'error', 'local/user-select-prefix': 'error' },
  },
  { ...lit.configs['flat/recommended'], files: ['src/**/*.ts'] },
  { ...litA11y.configs.recommended, files: ['src/**/*.ts'] },
  {
    files: ['{cli,scripts}/**/*.mjs', '*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['scripts/size-limit/*.mjs'],
    languageOptions: { globals: globals.browser },
  },
];
