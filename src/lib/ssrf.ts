import "server-only";
import { lookup } from "node:dns/promises";
import net from "node:net";
import { config } from "./config.ts";

/**
 * SSRF guard. The scanner fetches user-supplied URLs from the server (headless
 * Chrome, robots.txt, llms.txt, sitemap, bot probes), so every outbound request
 * must be limited to the public internet. Without this, anyone could point the
 * scanner at localhost, a cloud metadata service (169.254.169.254) or an internal
 * admin panel and read the response back through the report.
 *
 * Set ALLOW_PRIVATE_SCAN=true in .env.local to scan localhost during development.
 */

export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedUrlError";
  }
}

const allowPrivate = () => process.env.ALLOW_PRIVATE_SCAN === "true";

const WEB_PORTS = new Set(["", "80", "443", "8080", "8443"]);

/* ---------- IP classification ---------- */

function v4Private(a: number, b: number, c: number): boolean {
  return (
    a === 0 || // "this" network
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) || // IETF protocol assignments
    (a === 192 && b === 0 && c === 2) || // TEST-NET-1
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast, reserved, broadcast
  );
}

function isPrivateV4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  return v4Private(p[0], p[1], p[2]);
}

/** Expand any textual IPv6 form (including ::, embedded dotted quads) to 8 16-bit groups. */
function expandV6(ip: string): number[] | null {
  let s = ip.toLowerCase();
  const zone = s.indexOf("%");
  if (zone >= 0) s = s.slice(0, zone);
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const o = dotted[1].split(".").map(Number);
    if (o.length !== 4 || o.some((n) => n > 255)) return null;
    s = s.slice(0, -dotted[1].length) + ((o[0] << 8) | o[1]).toString(16) + ":" + ((o[2] << 8) | o[3]).toString(16);
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const groups = [...head, ...Array(fill).fill("0"), ...tail].map((h) => parseInt(h, 16));
  return groups.length === 8 && groups.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffff) ? groups : null;
}

function isPrivateV6(ip: string): boolean {
  const g = expandV6(ip);
  if (!g) return true;
  const embedded = (hi: number, lo: number) => v4Private(hi >> 8, hi & 255, lo >> 8);
  if (g.slice(0, 6).every((n) => n === 0)) return embedded(g[6], g[7]); // ::, ::1, IPv4-compatible
  if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff) return embedded(g[6], g[7]); // IPv4-mapped
  if (g[0] === 0x64 && g[1] === 0xff9b) return embedded(g[6], g[7]); // NAT64
  if (g[0] === 0x2002) return embedded(g[1], g[2]); // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true; // unique local fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true; // link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const kind = net.isIP(ip);
  return kind === 4 ? isPrivateV4(ip) : kind === 6 ? isPrivateV6(ip) : true;
}

/* ---------- URL checks ---------- */

const verdicts = new Map<string, { ok: boolean; reason?: string; until: number }>();
const VERDICT_TTL_MS = 15_000;

async function hostVerdict(host: string): Promise<{ ok: boolean; reason?: string }> {
  const cached = verdicts.get(host);
  if (cached && cached.until > Date.now()) return cached;

  let result: { ok: boolean; reason?: string };
  if (net.isIP(host)) {
    result = isPrivateIp(host) ? { ok: false, reason: "That address is private or internal." } : { ok: true };
  } else if (/(^|\.)(localhost|local|internal|localdomain|home|lan|corp)$/.test(host) || !host.includes(".")) {
    result = { ok: false, reason: "Internal hostnames cannot be scanned." };
  } else {
    try {
      const addrs = await lookup(host, { all: true, verbatim: true });
      if (!addrs.length) result = { ok: false, reason: "Could not resolve that hostname." };
      else if (addrs.some((a) => isPrivateIp(a.address))) result = { ok: false, reason: "That hostname points at a private or internal address." };
      else result = { ok: true };
    } catch {
      result = { ok: false, reason: "Could not resolve that hostname." };
    }
  }
  verdicts.set(host, { ...result, until: Date.now() + VERDICT_TTL_MS });
  if (verdicts.size > 500) for (const [k, v] of verdicts) if (v.until < Date.now()) verdicts.delete(k);
  return result;
}

/**
 * Throws BlockedUrlError unless the URL is http(s) on a public host.
 * `inline: true` also lets data:, blob: and about: through (needed for a rendered page's own subresources).
 */
export async function assertPublicUrl(raw: string, opts: { inline?: boolean } = {}): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new BlockedUrlError("That is not a valid URL.");
  }
  if (opts.inline && ["data:", "blob:", "about:"].includes(u.protocol)) return u;
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new BlockedUrlError("Only http and https URLs can be scanned.");
  if (u.username || u.password) throw new BlockedUrlError("URLs with embedded credentials are not allowed.");
  if (allowPrivate()) return u;
  if (!WEB_PORTS.has(u.port)) throw new BlockedUrlError("Only standard web ports (80, 443, 8080, 8443) can be scanned.");
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
  const verdict = await hostVerdict(host);
  if (!verdict.ok) throw new BlockedUrlError(verdict.reason || "That address cannot be scanned.");
  return u;
}

/* ---------- Guarded fetch ---------- */

export interface SafeFetchResult {
  status: number;
  headers: Headers;
  text: string;
  finalUrl: string;
  truncated: boolean;
}

/**
 * fetch() that re-validates every redirect hop and caps the body size, so a public URL
 * cannot bounce the server onto an internal one or stream an unbounded response.
 */
export async function safeFetch(
  url: string,
  init: RequestInit & { maxBytes?: number; maxRedirects?: number; timeoutMs?: number } = {}
): Promise<SafeFetchResult> {
  const { maxBytes = 512 * 1024, maxRedirects = config.maxRedirects(), timeoutMs = 8000, ...rest } = init;
  let current = url;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const target = await assertPublicUrl(current);
    const res = await fetch(target, { ...rest, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      await res.body?.cancel().catch(() => {});
      current = new URL(loc, target).href;
      continue;
    }
    let text = "";
    let truncated = false;
    if (res.body && maxBytes > 0) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        got += value.byteLength;
        text += dec.decode(value, { stream: true });
        if (got >= maxBytes) {
          truncated = true;
          await reader.cancel().catch(() => {});
          break;
        }
      }
    } else {
      await res.body?.cancel().catch(() => {});
    }
    return { status: res.status, headers: res.headers, text, finalUrl: target.href, truncated };
  }
  throw new BlockedUrlError("Too many redirects.");
}
