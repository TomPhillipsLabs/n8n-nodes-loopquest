// Stricter pass for publishing: inherit the base config (keeping its
// intentional rule disables) and tighten the package-name check.
module.exports = {
  extends: './.eslintrc.js',
  overrides: [
    {
      files: ['package.json'],
      plugins: ['eslint-plugin-n8n-nodes-base'],
      rules: {
        'n8n-nodes-base/community-package-json-name-still-default': 'error',
      },
    },
  ],
};
