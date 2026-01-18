import { baseConfig } from "./base.js";

/** @type {import('eslint').Linter.Config[]} */
export default [
  ...baseConfig,
  {
    files: ["**/*.ts"],
    rules: {
      // Node.js spécifique
      "no-process-exit": "off",
    },
  },
];
