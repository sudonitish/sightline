import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  serverExternalPackages: ['puppeteer', 'puppeteer-extra', 'puppeteer-extra-plugin-stealth', 'cheerio'],
  transpilePackages: ['@material/web', 'lit', 'lit-element', 'lit-html', '@lit/reactive-element'],
};

export default nextConfig;
