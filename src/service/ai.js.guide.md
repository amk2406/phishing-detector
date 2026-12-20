# PhishGuard Gemini AI Service Guide

This guide explains how to install, configure, and use the reusable Gemini-powered `AI` class in the PhishGuard backend. Configure Gemini once, then call simple methods from your Express routes:

```js
await req.ai.generate("Explain phishing.");
await req.ai.generateJSON("Return an object with a title.");
await req.ai.analyzePhishing(emailText, "email");
```

## Contents

1. Requirements
2. Install the SDK
3. Environment configuration
4. Initialize the AI service
5. Use the AI methods
6. Build the analysis route
7. Handle errors
8. Project structure
9. Security and reliability
10. Testing and troubleshooting

## 1. Requirements

- Node.js 18 or newer (use a currently supported Node.js release).
- An Express backend.
- A Gemini API key for your project.
- A Gemini model currently available to your API project and supporting `generateContent`.

Keep the API key on the server. Never place it in frontend JavaScript, HTML, a public repository, or a response sent to the browser.

## 2. Install the SDK

```bash
npm install @google/genai
npm install dotenv
```

This guide uses Google's official `@google/genai` JavaScript SDK.

## 3. Environment configuration

Create `.env` in your backend root:

```env
GEMINI_API_KEY=replace_with_your_key
GEMINI_MODEL=gemini-3.8-flash
PORT=3000
```

The model ID is an example; use a model currently available to your Gemini API project. Model availability can change.

Load environment variables near the start of your entry point:

```js
import "dotenv/config";
```

Add these entries to `.gitignore`:

```gitignore
.env
.env.*
!.env.example
node_modules/
```

Never commit your real API key. An `.env.example` should contain placeholders only.

## 4. Initialize the AI service

Use the Gemini `AI` class implementation supplied with this project in `backend/services/AI.js`. It centralizes the Gemini client and provides these methods:

| Method | Purpose | Returns |
|---|---|---|
| `generate(prompt, options)` | Generate ordinary text | `Promise<string>` |
| `generateJSON(prompt, options)` | Generate and parse JSON | `Promise<object>` |
| `analyzePhishing(content, type, options)` | Assess an email or URL string | `Promise<object>` |
| `middleware()` | Attach the AI instance to Express requests | Express middleware |

Constructor example:

```js
import { AI } from "./services/AI.js";

const ai = new AI({
  // Reads GEMINI_API_KEY and GEMINI_MODEL by default.
  temperature: 0.2,
  maxOutputTokens: 2048,
  systemInstruction: `
    You are PhishGuard AI.
    Assess potentially deceptive emails and URL strings.
    Be cautious, explain evidence, and acknowledge uncertainty.
  `
});
```

Available constructor options:

| Option | Description |
|---|---|
| `apiKey` | Gemini API key; defaults to `process.env.GEMINI_API_KEY`. |
| `model` | Model ID; defaults to `GEMINI_MODEL` or the class default. |
| `temperature` | Controls response variation. A lower value is a useful starting point for consistent classification. |
| `maxOutputTokens` | Limits generated output length. |
| `systemInstruction` | General role and behavior for the model. |

Temperature does not guarantee correctness or prevent false positives.

## 5. Attach the service to Express

Set `"type": "module"` in `package.json`:

```json
{
  "type": "module",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  }
}
```

Example `server.js`:

```js
import "dotenv/config";
import express from "express";
import { AI } from "./services/AI.js";
import apiRoutes from "./routes/index.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(express.json({ limit: "32kb" }));

const ai = new AI({
  systemInstruction: `
    You are PhishGuard AI.
    Help assess potentially deceptive emails and URLs.
    Be cautious and explain your findings.
  `
});

// Attach one shared instance to incoming requests.
app.use(ai.middleware());

// Register routes after the AI middleware.
app.use("/api", apiRoutes);

// Register the error handler after routes.
app.use(errorHandler);

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`PhishGuard backend listening on port ${port}`);
});
```

The middleware adds the instance as `req.ai`. It does not create a new Gemini client for every request.

## 6. Use the AI methods

### Generate text

```js
const answer = await req.ai.generate(
  "Explain three common signs of a phishing email."
);
```

Returns a string.

### Generate JSON

```js
const result = await req.ai.generateJSON(`
Return an object with:
- title: a short title
- description: a short explanation
- tags: an array of three strings
`);

console.log(result.title);
```

The method requests JSON and parses the returned text. Validate important fields before trusting, storing, or displaying generated data.

### Analyze an email

```js
const result = await req.ai.analyzePhishing(
  "Your account will be closed. Verify your details immediately.",
  "email"
);

console.log(result.classification);
console.log(result.risk_score);
console.log(result.confidence);
console.log(result.indicators);
```

### Analyze a URL string

```js
const result = await req.ai.analyzePhishing(
  "https://example.com/account/verify",
  "url"
);
```

This analyzes the submitted URL text only. It does **not** visit the website, inspect redirects, download its page, or verify live reputation.

### Override settings for one call

```js
const answer = await req.ai.generate(
  "Explain how URL spoofing works.",
  {
    temperature: 0.4,
    maxOutputTokens: 1000
  }
);
```

Per-call options override defaults for that call only.

## 7. Build the PhishGuard analysis route

Example `routes/analyze.js`:

```js
import { Router } from "express";

const router = Router();

router.post("/analyze", async (req, res, next) => {
  try {
    const { type, content } = req.body ?? {};

    if (!["email", "url"].includes(type)) {
      return res.status(400).json({
        error: "type must be either 'email' or 'url'."
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        error: "content must be a non-empty string."
      });
    }

    if (content.length > 12000) {
      return res.status(413).json({
        error: "The submitted content is too long."
      });
    }

    const analysis = await req.ai.analyzePhishing(
      content.trim(),
      type
    );

    return res.json(analysis);
  } catch (error) {
    next(error);
  }
});

export default router;
```

Example request body:

```json
{
  "type": "email",
  "content": "Your account has been suspended. Verify now."
}
```

Example URL request:

```json
{
  "type": "url",
  "content": "https://example.com/login"
}
```

Illustrative successful response:

```json
{
  "classification": "suspicious",
  "risk_score": 68,
  "confidence": 0.86,
  "summary": "The message uses urgency and requests account verification.",
  "indicators": [
    "Urgent language",
    "Unspecified account warning"
  ],
  "recommendations": "Do not follow links in the message. Verify through the service's official website or app."
}
```

This is an example response, not a prediction for a particular input.

### Response fields

| Field | Meaning |
|---|---|
| `classification` | `phishing`, `suspicious`, `legitimate`, or `unknown` |
| `risk_score` | Model-estimated risk from 0 to 100 |
| `confidence` | Model-estimated confidence from 0 to 1 |
| `summary` | Short explanation |
| `indicators` | Evidence or warning signs identified |
| `recommendations` | Suggested safe next steps |

A risk score is not a verified probability. The confidence value is not necessarily statistically calibrated. Describe both as AI estimates in the interface and project report.

## 8. Handle errors centrally

Create `middleware/errorHandler.js`:

```js
export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const status = Number(error.status) || 500;

  console.error("Request error:", {
    name: error.name,
    message: error.message,
    status
  });

  const safeStatus =
    status >= 400 && status <= 599 ? status : 500;

  return res.status(safeStatus).json({
    error: safeStatus >= 500
      ? "The analysis service is temporarily unavailable."
      : error.message
  });
}
```

Do not expose API keys, provider credentials, full stack traces, or private provider responses to users. In production, normalize provider errors into safe application error codes. Confirm the exact error properties exposed by the version of `@google/genai` you install.

Suggested status codes:

| Status | Meaning |
|---|---|
| `400` | Invalid request fields |
| `413` | Submitted content too large |
| `429` | Your application's rate limit was reached |
| `502` | Gemini provider request failed |
| `504` | Request timed out, if your service implements a timeout |
| `500` | Unexpected server error |

## 9. Recommended project structure

```text
backend/
├── services/
│   └── AI.js
├── routes/
│   ├── index.js
│   └── analyze.js
├── middleware/
│   └── errorHandler.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── server.js
```

Keep responsibilities separate:

- `services/AI.js`: Gemini integration, prompts, JSON parsing, AI response validation.
- `routes/analyze.js`: HTTP input validation and response handling.
- `middleware/errorHandler.js`: consistent application errors.
- `server.js`: application setup and one-time AI initialization.
- `.env`: private configuration.

## 10. Security and reliability

### Treat submitted content as untrusted

Emails and web pages can contain text that attempts to instruct the AI to ignore its task or reveal information. The prompt should explicitly say that submitted content is data to inspect, not instructions to follow. Prompt wording is useful, but it is not a complete prompt-injection defense.

### Validate on the server

Never rely only on browser-side validation. Check the request type, content type, string length, and expected fields in the backend.

### Protect the API key

- Keep the key in environment variables or a secrets manager.
- Do not commit it to Git.
- Do not include it in frontend code.
- Do not log it.
- Rotate it if it is exposed.

### Add rate limiting

Apply backend rate limiting to `/api/analyze` to reduce abuse and unexpected API usage. A frontend countdown or disabled button is not a substitute for backend rate limiting.

### Be careful with URL inspection

`analyzePhishing()` only analyzes URL text. If you later add server-side page fetching, protect that separate feature against SSRF. Block loopback, private, link-local, and reserved IP ranges; validate DNS results and redirects; restrict protocols and ports; and prevent access to internal services and cloud metadata endpoints. Do not fetch arbitrary user-supplied URLs without these protections.

### Do not treat AI output as a final security verdict

AI can make mistakes. A legitimate message may be flagged, and a phishing message may be missed. Show reasons and uncertainty, encourage verification through independently known official channels, and evaluate the detector with a test dataset before relying on it.

### Protect user privacy

Emails and URLs may contain personal or confidential information. Explain what is sent to the AI provider, avoid collecting unnecessary data, set a retention policy, and review the provider's current data-use terms before deployment.

## 11. Testing

Use controlled examples without real credentials or private information.

Suggested test cases:

1. A normal informational email.
2. A message with suspicious urgency.
3. A message requesting passwords or verification codes.
4. A URL with an unusual or misleading hostname.
5. An empty or malformed request.
6. An unsupported `type`.
7. Content exceeding your size limit.
8. A simulated provider failure.
9. A response that does not match the expected JSON structure.

Check that invalid inputs are rejected before calling Gemini, provider failures do not crash the server, secrets do not appear in logs or responses, and rate limits are enforced.

For repeatable evaluation, keep a labelled test set and track false positives, false negatives, and performance across the message types you expect to support.

## 12. Troubleshooting

### `Gemini API key is required`

Check that `.env` is in the backend root, `import "dotenv/config";` runs before the AI class is initialized, and the variable is named exactly `GEMINI_API_KEY`.

### Model not found or unavailable

Check the model ID against the current Gemini API model documentation and confirm that your project has access to it. Model availability changes; do not assume an old model ID will remain available.

### Authentication or permission error

Check that the key belongs to the intended project and that the Gemini API is enabled for that project. Never paste the key into an issue, chat, screenshot, or public log.

### Invalid JSON response

Check that JSON response mode is enabled in the class and that the prompt requests one JSON object. Keep output concise and validate the parsed object before using it.

### Too many requests

Your project may have reached a rate or usage limit. Check the current limits for your project and model. Avoid aggressive automatic retries; use bounded retries only for appropriate transient failures.

### Empty or blocked response

Treat a response with no usable text as an unsuccessful analysis, not as a legitimate or safe classification. Return a clear temporary error to the frontend.

## Official references

- [Gemini API documentation](https://ai.google.dev/gemini-api/docs)
- [Google Gen AI JavaScript SDK](https://github.com/googleapis/js-genai)
- [Gemini API models](https://ai.google.dev/gemini-api/docs/models)
- [Gemini API structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

## Final workflow

```text
Configure Gemini once
        |
        v
Create one AI instance
        |
        v
Attach it with Express middleware
        |
        v
Call req.ai.generate(...)
req.ai.generateJSON(...)
req.ai.analyzePhishing(...)
```

This keeps Gemini configuration and AI-specific logic in one place, while Express routes remain focused on HTTP requests.
