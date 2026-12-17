/**
 * Writes dist/_headers for Cloudflare Pages after every build.
 *
 * The Content-Security-Policy allows scripts only from this origin, Cloudflare Turnstile and the
 * exact inline scripts Astro emitted (by SHA-256 hash, recomputed on each build), so there is no
 * 'unsafe-inline' for scripts. Inline styles stay allowed (view-transition names, the font faces).
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : [];
});

const INLINE = /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g;

export default function securityHeaders() {
  return {
    name: 'af-security-headers',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const hashes = new Set();
        for (const file of walk(root)) {
          for (const m of readFileSync(file, 'utf8').matchAll(INLINE)) {
            if (m[1].trim()) hashes.add(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
          }
        }
        const turnstile = 'https://challenges.cloudflare.com';
        const csp = [
          "default-src 'self'",
          `script-src 'self' ${[...hashes].join(' ')} ${turnstile} https://static.cloudflareinsights.com`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "connect-src 'self' https://cloudflareinsights.com",
          `frame-src ${turnstile}`,
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'none'",
          'upgrade-insecure-requests',
        ].join('; ');
        const headers = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/og/*
  Cache-Control: public, max-age=86400

/emblem/*
  Cache-Control: public, max-age=86400
`;
        writeFileSync(join(root, '_headers'), headers);
        logger.info(`_headers written (CSP with ${hashes.size} inline script hashes)`);
      },
    },
  };
}
