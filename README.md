# 🛡️ Phishing Detector (Node.js + Google Gemini)

Advanced phishing URL detector with:

- **Google Gemini** for intelligent analysis
- **file-json-db** to persist known fake / phishing links
- **No authentication** (public API)
- **Rate limiting** (per IP)
- **Bot / non-browser request blocking** (User-Agent + Accept heuristics)

---

## Features

| Feature | Description |
|---------|-------------|
| Gemini analysis | Deep phishing / typosquatting / brand-impersonation check |
| Cache layer | Previously confirmed phishing URLs returned instantly from JSON DB |
| Rate limit | Configurable per-IP limit (default 30 req / 15 min) |
| Bot filter | Blocks curl, wget, python-requests, headless browsers, scrapers, etc. |
| Simple UI | Clean dark frontend at `/` |

---

## Quick Start

### 1. Install dependencies

```bash
cd phishing-detector
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set your Gemini key:

```env
GEMINI_API_KEY=your_key_here
PORT=3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=30
GEMINI_MODEL=gemini-2.0-flash
```

Get a free key at: https://aistudio.google.com/apikey

### 3. Run

```bash
npm start
# or with auto-reload
npm run dev
```

Open http://localhost:3000

---

## API

### `POST /api/check`

Check a URL.

**Body**
```json
{
  "url": "https://paypa1-secure-login.xyz/signin",
  "force": false
}
```

- `force: true` → skip cache and always call Gemini

**Success response**
```json
{
  "success": true,
  "source": "gemini",
  "url": "...",
  "domain": "paypa1-secure-login.xyz",
  "isPhishing": true,
  "confidence": 92,
  "riskLevel": "phishing",
  "reasons": ["Typosquatting of PayPal", "Suspicious TLD"],
  "brandTargeted": "PayPal",
  "indicators": { ... },
  "recommendation": "Do not open this link.",
  "cached": false
}
```

### `GET /api/fake-links?limit=50`

List stored phishing links (also rate-limited + bot-filtered).

### `GET /health`

Simple health check.

---

## How the bot filter works

The middleware rejects requests that:

1. Have empty or very short `User-Agent`
2. Match known bot/scraper patterns (`curl`, `python-requests`, `puppeteer`, `scrapy`, etc.)
3. Look non-browser (no sensible `Accept` header and non-browser UA)

Real browsers (Chrome, Firefox, Safari, Edge, etc.) pass through.

---

## Project structure

```
phishing-detector/
├── package.json
├── .env.example
├── README.md
├── public/
│   └── index.html          # Frontend UI
├── data/                   # file-json-db storage (auto-created)
└── src/
    ├── server.js           # Express app
    ├── gemini.js           # Gemini analysis
    ├── db.js               # file-json-db helpers
    └── middleware.js       # Rate limit + bot filter
```

---

## Notes

- High-confidence phishing results (`confidence >= 70`) are automatically saved.
- Confidence ≥ 90 also marks the **domain** so future URLs on the same domain are blocked faster.
- This is a detection helper, not a complete security product. Always combine with other defenses.
