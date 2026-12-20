import rateLimit from 'express-rate-limit';

/**
 * Rate limiter – no auth, but protects the API from abuse
 */
export const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  limit: Number(process.env.RATE_LIMIT_MAX) || 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests. Please slow down and try again later.',
  },
  keyGenerator: (req) => {
    // Prefer real IP behind proxies
    return req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || 'unknown';
  },
});

/**
 * Basic bot / non-browser request filter
 * Blocks common bots, scrapers, and headless clients that lack a real browser UA
 * or send empty / suspicious Accept headers.
 * This is NOT full authentication – just a lightweight gate.
 */
export function blockBotsAndNonBrowser(req, res, next) {
  const ua = (req.headers['user-agent'] || '').toLowerCase();
  const accept = (req.headers['accept'] || '').toLowerCase();
  const acceptLang = req.headers['accept-language'];

  // Empty or extremely short UA → almost always a bot/script
  if (!ua || ua.length < 12) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: browser-like User-Agent required',
    });
  }

  // Known bot / scraper signatures
  const botPatterns = [
    /bot\b/,
    /crawler/,
    /spider/,
    /scraper/,
    /curl\//,
    /wget/,
    /python-requests/,
    /python-urllib/,
    /go-http-client/,
    /java\//,
    /okhttp/,
    /httpclient/,
    /libwww/,
    /scrapy/,
    /headless/,
    /phantomjs/,
    /selenium/,
    /puppeteer/,
    /playwright/,
    /axios\//,
    /node-fetch/,
    /postman/,
    /insomnia/,
    /httpie/,
  ];

  if (botPatterns.some((re) => re.test(ua))) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: automated / non-browser clients are not allowed',
    });
  }

  // Prefer requests that look like real browsers (Accept + Accept-Language)
  // Allow pure API tools that still send a decent UA, but reject pure empty Accept
  if (!accept || accept === '*/*') {
    // Still allow if UA clearly looks like a modern browser
    const browserLike = /mozilla|chrome|safari|firefox|edg|opera|brave/i.test(ua);
    if (!browserLike) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: requests must come from a browser',
      });
    }
  }

  // Optional: require Accept-Language for stricter mode (commented out by default)
  // if (!acceptLang) {
  //   return res.status(403).json({ success: false, error: 'Forbidden' });
  // }

  next();
}

/**
 * Simple request logger
 */
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms}ms) ip=${req.ip}`
    );
  });
  next();
}
