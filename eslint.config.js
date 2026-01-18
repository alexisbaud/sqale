import reactConfig from "@sqale/eslint-config/react";

export default [
  ...reactConfig,
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/.turbo/**"],
  },
];
