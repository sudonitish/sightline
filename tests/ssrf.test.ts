import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateIp, assertPublicUrl, BlockedUrlError } from "../src/lib/ssrf.ts";

test("private and special IPv4 are blocked", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "0.0.0.0", "100.64.0.1"]) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
});

test("public IPv4 is allowed", () => {
  for (const ip of ["8.8.8.8", "93.184.216.34"]) assert.equal(isPrivateIp(ip), false, ip);
});

test("IPv6 loopback, link-local, ULA and mapped private are blocked", () => {
  for (const ip of ["::1", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1"]) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
});

test("bad schemes and private literals are rejected", async () => {
  for (const u of ["file:///etc/passwd", "ftp://example.com", "http://127.0.0.1/", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://0x7f000001/"]) {
    await assert.rejects(() => assertPublicUrl(u), BlockedUrlError, u);
  }
});
