// בדיקה לשגיאות בלבד, לא לסגנון. כלי פיתוח: שום דבר מכאן לא נכנס ל-APK או לתוסף.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['**/node_modules/', 'android/app/build/', 'android/app/src/main/assets/', 'android/.gradle/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    // PAGE_JS ו-SHOP_JS נכתבים לתוך המסך ב-android/build-assets.mjs
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...globals.webextensions, PAGE_JS: 'readonly', SHOP_JS: 'readonly' } }
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { sourceType: 'module', globals: { ...globals.node, ...globals.browser } }
  },
  {
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-useless-assignment': 'off',
      'no-control-regex': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }]
    }
  }
];
