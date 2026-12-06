import { defineConfig, globalIgnores } from "eslint/config";
import vitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default defineConfig([
  ...vitals,
  ...typescript,
  globalIgnores([
    ".next/**",
    ".next-baseline/**",
    "next-env.d.ts",
    "My-Portfolio.projects.js",
    ".npm/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);
