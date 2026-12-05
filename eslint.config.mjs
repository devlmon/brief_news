import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["dist/**", "node_modules/**"],
  },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: {
      globals: globals.browser,
      sourceType: "module",
    },
  },
  {
    files: [
      "src/scripts/modules/footer.mjs",
      "src/scripts/modules/getNews.mjs",
      "src/scripts/modules/header.mjs",
      "src/scripts/modules/main.mjs",
      "src/scripts/modules/newsCard.mjs",
      "src/scripts/modules/newsCache.mjs",
      "src/scripts/builders/feedBuilder.js",
      "src/scripts/builders/forYouBuilder.js",
      "src/scripts/builders/interestBuilder.js",
      "src/scripts/builders/mainBuilder.js",
      "src/scripts/utils.mjs",
    ],
    languageOptions: {
      globals: globals.browser,
      sourceType: "module",
    },
  },
  {
    files: ["server.mjs", "src/server/**/*.mjs", "vite.config.mjs"],
    languageOptions: {
      globals: globals.node,
      sourceType: "module",
    },
  },
];
