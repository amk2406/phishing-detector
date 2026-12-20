import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn('[WARN] GEMINI_API_KEY is not set. Detection will fail until you add it to .env');
}

const ai = new GoogleGenAI({ apiKey: apiKey || 'missing' });
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

const SYSTEM_PROMPT = `You are an expert cybersecurity analyst specializing in phishing, brand impersonation, and malicious URL detection.

Analyze the given URL and return ONLY a valid JSON object (no markdown, no extra text) with this exact shape:

{
  "isPhishing": boolean,
  "confidence": number,          // 0-100
  "riskLevel": "safe" | "suspicious" | "phishing" | "critical",
  "reasons": string[],           // short bullet reasons
  "brandTargeted": string | null,
  "indicators": {
    "typosquatting": boolean,
    "suspiciousTLD": boolean,
    "ipAddressHost": boolean,
    "excessiveSubdomains": boolean,
    "homograph": boolean,
    "urgencyLanguage": boolean,
    "mismatchedBrand": boolean,
    "knownBadPattern": boolean
  },
  "recommendation": string       // one short action sentence
}

Rules:
- Be strict but fair. Legitimate sites (google.com, github.com, microsoft.com, etc.) must score low risk.
- Flag common phishing patterns: misspellings of popular brands, free subdomains used for login pages, IP hosts, odd TLDs (.xyz, .top, .buzz, .tk, etc.), long random paths, credential harvesting paths.
- confidence must reflect how sure you are.
- reasons should be concrete and useful.`;

/**
 * Ask Gemini to analyze a URL for phishing signals
 */
export async function analyzeWithGemini(url) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const userPrompt = `Analyze this URL for phishing / brand impersonation risk:\n\n${url}`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: userPrompt,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.1,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json',
    },
  });

  const text = response.text?.trim() || '';

  // Try to parse JSON (Gemini sometimes wraps it)
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    // fallback: extract first JSON object
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('Gemini returned non-JSON response');
    }
  }

  // Normalize / defaults
  return {
    isPhishing: Boolean(parsed.isPhishing),
    confidence: Math.min(100, Math.max(0, Number(parsed.confidence) || 0)),
    riskLevel: parsed.riskLevel || (parsed.isPhishing ? 'phishing' : 'safe'),
    reasons: Array.isArray(parsed.reasons) ? parsed.reasons : [],
    brandTargeted: parsed.brandTargeted || null,
    indicators: parsed.indicators || {},
    recommendation: parsed.recommendation || '',
    rawModel: MODEL,
  };
}
