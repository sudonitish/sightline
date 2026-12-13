/**
 * Operational settings read from the environment.
 * Every value has a default and a safe range. Anything missing, not a number
 * or out of range falls back to the default, so a typo cannot disable a limit
 * or set an absurd one. SSRF protections and scoring are deliberately NOT here.
 */
export function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? Math.floor(n) : fallback;
}

export const config = {
  /** Time allowed for the browser to load the scanned page. */
  pageTimeoutMs: () => envInt("SCAN_PAGE_TIMEOUT_SECONDS", 30, 5, 120) * 1000,
  /** Time for small side fetches: robots.txt, sitemap, llms.txt, bot probes. */
  fetchTimeoutMs: () => envInt("SCAN_FETCH_TIMEOUT_SECONDS", 6, 2, 30) * 1000,
  /** Time for the W3C HTML checker. */
  validatorTimeoutMs: () => envInt("SCAN_VALIDATOR_TIMEOUT_SECONDS", 12, 5, 60) * 1000,
  /** Time for each Google PageSpeed Insights call. */
  psiTimeoutMs: () => envInt("PSI_TIMEOUT_SECONDS", 100, 30, 300) * 1000,
  /** Redirects followed per fetch. Each hop is still checked for SSRF. */
  maxRedirects: () => envInt("SCAN_MAX_REDIRECTS", 5, 1, 10),
  /** Size caps in KB for robots.txt, sitemap and other small files. */
  maxRobotsBytes: () => envInt("SCAN_MAX_ROBOTS_KB", 512, 64, 4096) * 1024,
  maxSitemapBytes: () => envInt("SCAN_MAX_SITEMAP_KB", 400, 64, 4096) * 1024,
  maxTextFileBytes: () => envInt("SCAN_MAX_TEXTFILE_KB", 200, 64, 4096) * 1024,
};
