const baseConfig = require('./.eslintrc.js');

// Stricter pass for publishing: re-enable every rule the base config relaxes.
module.exports = {
  ...baseConfig,
  overrides: baseConfig.overrides.map((override) => ({ ...override, rules: {} })),
};
