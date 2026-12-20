import { JSONDB } from 'file-json-db';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data');

const db = new JSONDB(dbPath);

/** Collection of known phishing / fake links */
export const fakeLinks = db.collection({
  name: 'fake_links',
  autoId: true,
  indexes: ['url', 'domain', 'normalizedUrl'],
});

/**
 * Normalize a URL for consistent storage & lookup
 */
export function normalizeUrl(raw) {
  try {
    let url = raw.trim().toLowerCase();
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }
    const parsed = new URL(url);
    // strip trailing slash, hash, and common tracking params
    parsed.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach(
      (p) => parsed.searchParams.delete(p)
    );
    let normalized = parsed.origin + parsed.pathname.replace(/\/$/, '') + parsed.search;
    return normalized;
  } catch {
    return raw.trim().toLowerCase();
  }
}

/**
 * Extract domain from URL
 */
export function extractDomain(raw) {
  try {
    let url = raw.trim();
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * Check if a URL (or its domain) is already marked as fake
 */
export function isKnownFake(url) {
  const normalized = normalizeUrl(url);
  const domain = extractDomain(url);

  // exact normalized match
  const exact = fakeLinks.findOne({ normalizedUrl: normalized });
  if (exact) return { known: true, match: exact, reason: 'exact_match' };

  // domain-level match (optional stricter mode)
  if (domain) {
    const domainHit = fakeLinks.findOne({ domain, markDomain: true });
    if (domainHit) return { known: true, match: domainHit, reason: 'domain_match' };
  }

  return { known: false };
}

/**
 * Save a confirmed phishing URL
 */
export function saveFakeLink({ url, score, reasons, source = 'gemini', markDomain = false }) {
  const normalized = normalizeUrl(url);
  const domain = extractDomain(url);

  // avoid duplicates
  const existing = fakeLinks.findOne({ normalizedUrl: normalized });
  if (existing) {
    fakeLinks.updateOne(
      { normalizedUrl: normalized },
      {
        $set: {
          lastSeen: new Date().toISOString(),
          score: Math.max(existing.score || 0, score || 0),
          hitCount: (existing.hitCount || 1) + 1,
        },
      }
    );
    return existing;
  }

  return fakeLinks.insert({
    url: url.trim(),
    normalizedUrl: normalized,
    domain,
    score: score ?? 90,
    reasons: reasons || [],
    source,
    markDomain: !!markDomain,
    hitCount: 1,
    createdAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
  });
}

/**
 * List recent fake links (for admin/debug)
 */
export function listFakeLinks(limit = 50) {
  return fakeLinks
    .find({})
    .sort({ lastSeen: -1 })
    .limit(limit)
    .toArray();
}

export default db;
