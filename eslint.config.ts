import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import unicorn from "eslint-plugin-unicorn"
import prettierRecommended from "eslint-plugin-prettier/recommended"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/.output/**",
    "**/.discord-typed/**",
    "**/coverage/**",
    "**/*.min.*",
    "**/bin/**",
  ]),

  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node, ...globals.es2023 },
    },
  },

  js.configs.recommended,

  ...tseslint.configs.recommendedTypeChecked.map((c) => ({
    ...c,
    files: ["**/*.{ts,mts,cts}"],
  })),
  ...tseslint.configs.stylisticTypeChecked.map((c) => ({
    ...c,
    files: ["**/*.{ts,mts,cts}"],
  })),

  {
    files: ["**/*.{ts,mts,cts}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-non-null-assertion": "warn",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true, allowBoolean: true },
      ],
    },
  },

  {
    plugins: { unicorn },
    rules: {
      "unicorn/prefer-node-protocol": "error",
      "unicorn/no-array-for-each": "off",
      "unicorn/filename-case": ["error", { case: "kebabCase" }],
      "unicorn/prevent-abbreviations": [
        "error",
        {
          checkFilenames: false,
          checkProperties: false,
          allowList: {
            // Domain-accepted: CLI argv conventions
            args: true,
            argv: true,
            // TS/framework convention (tsconfig.compilerOptions.rootDir/outDir)
            rootDir: true,
            srcDir: true,
            outDir: true,
            distDir: true,
            cacheDir: true,
            buildDir: true,
            // Discord/db domain shortcuts
            db: true,
            // Common
            env: true,
            pkg: true,
            lib: true,
          },
          replacements: {
            ctx: { context: true },
            opts: { options: true },
            err: { error: true },
            cb: { callback: true },
            fn: { function: true, handler: true },
            cfg: { config: true },
            obj: { object: true },
            str: { string: true, text: true },
            num: { number: true },
            val: { value: true },
            idx: { index: true },
            tmp: { temporary: true },
            req: { request: true },
            res: { response: true, result: true },
            // Disable unicorn defaults for ecosystem-standard short names
            dev: false,
            prod: false,
            env: false,
            dir: false,
            ref: false,
            params: false,
            args: false,
            props: false,
          },
        },
      ],
    },
  },

  {
    files: ["**/*.{test,spec}.{ts,js}", "**/test/**/*.{ts,js}"],
    rules: {
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },

  prettierRecommended,
])
