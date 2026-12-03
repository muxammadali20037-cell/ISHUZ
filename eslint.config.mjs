import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // tezlik (2026-12-03): "@/lib/format" hammasini (libphonenumber, date-fns) har sahifaga olib kelardi — aniq fayldan oling
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/format",
              message: "Aniq fayldan oling: @/lib/format/core (yengil), @/lib/format/phone (telefon maydoni), @/lib/format/date (sanalar).",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    "legacy/**",
    "src/types/database.types.ts",
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-e2e/**",
    "e2e/.stack/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
