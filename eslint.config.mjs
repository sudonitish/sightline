import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // External Lighthouse / CrUX / W3C payloads are deeply dynamic JSON;
      // typing every node adds noise without safety here.
      "@typescript-eslint/no-explicit-any": "off",
      // Screenshots (data URIs), og:images and favicons are arbitrary remote/raw
      // sources that next/image can't optimize — raw <img> is intentional here.
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Static reference mockup — not part of the Next app.
    "SEO dash/**",
    "src/.next/**",
  ]),
]);

export default eslintConfig;
