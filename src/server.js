import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { analyzeWithGemini } from './gemini.js';
import {
  isKnownFake,
  saveFakeLink,
  listFakeLinks,
  normalizeUrl,
  extractDomain,
} from './db.js';
import { apiLimiter, blockBotsAndNonBrowser, requestLogger } from './middleware.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// ── Security & basics ──────────────────────────────────────────
app.set('trust proxy', 1); // needed for correct IP behind reverse proxy
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true })); // open CORS – no auth required
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(requestLogger);

// Serve simple frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── Health ─────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ── Main detection endpoint ────────────────────────────────────
// No auth, but rate-limited + bot filter
app.post(
  '/api/check',
  blockBotsAndNonBrowser,
  apiLimiter,
  async (req, res) => {
    try {
      const { url, force = false } = req.body || {};

      if (!url || typeof url !== 'string' || url.trim().length < 4) {
        return res.status(400).json({
          success: false,
          error: 'A valid "url" string is required in the body',
        });
      }

      const cleanUrl = url.trim();
      const domain = extractDomain(cleanUrl);

      // 1. Fast path – already in our fake-links DB
      if (!force) {
        const known = isKnownFake(cleanUrl);
        if (known.known) {
          return res.json({
            success: true,
            source: 'cache',
            url: cleanUrl,
            domain,
            isPhishing: true,
            confidence: known.match.score ?? 95,
            riskLevel: 'phishing',
            reasons: known.match.reasons || ['Previously detected and stored as phishing'],
            brandTargeted: known.match.brandTargeted || null,
            recommendation: 'Do not visit this link. It has been flagged as phishing.',
            cached: true,
            matchReason: known.reason,
          });
        }
      }

      // 2. Ask Gemini
      const analysis = await analyzeWithGemini(cleanUrl);

      // 3. Persist confirmed phishing
      if (analysis.isPhishing && analysis.confidence >= 70) {
        saveFakeLink({
          url: cleanUrl,
          score: analysis.confidence,
          reasons: analysis.reasons,
          source: 'gemini',
          markDomain: analysis.confidence >= 90, // high confidence → also mark domain
        });
      }

      return res.json({
        success: true,
        source: 'gemini',
        url: cleanUrl,
        domain,
        ...analysis,
        cached: false,
      });
    } catch (err) {
      console.error('[check error]', err.message);
      return res.status(500).json({
        success: false,
        error: err.message || 'Internal analysis error',
      });
    }
  }
);

// ── List stored fake links (also rate-limited + bot-filtered) ──
app.get(
  '/api/fake-links',
  blockBotsAndNonBrowser,
  apiLimiter,
  (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const items = listFakeLinks(limit);
    res.json({ success: true, count: items.length, items });
  }
);

// ── Fallback ───────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});


export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n🛡️  Phishing Detector running on http://localhost:${PORT}`);
    console.log(`   POST /api/check          { "url": "https://..." }`);
    console.log(`   GET  /api/fake-links     list known phishing links`);
    console.log(`   GET  /health\n`);
  });
}