# PhishGuard — Phishing Detector

**PhishGuard** is an AI-assisted phishing awareness and detection interface developed as a cybersecurity countermeasure for a CYB 203 group assignment on cybercrimes, laws and countermeasures.

The application is intended to let a user submit suspicious email/message content or a website URL and receive an understandable assessment containing a classification, risk score, confidence value, indicators and recommended next steps.

> **Project status:** Front-end interface. The backend, AI integration, validation, storage policy and production security controls are implemented separately.

## 1. Problem statement

Phishing is a form of social engineering in which an attacker impersonates a trusted person or organization to manipulate a recipient into disclosing information, visiting a harmful website, making a payment or performing another unsafe action.

People may have difficulty identifying deceptive messages, particularly when the message uses convincing branding, urgent language or links that resemble legitimate websites.

PhishGuard is designed to support safer decision-making by presenting potential warning signs in clear language.

## 2. Project objectives

- Provide a simple interface for submitting suspicious emails, messages and URLs.
- Connect submitted content to a server-side AI analysis service.
- Display a phishing classification and a risk score from 0 to 100.
- Display model confidence separately from the risk score.
- Explain the indicators that influenced the assessment.
- Provide practical recommendations for safer next steps.
- Promote cybersecurity awareness and responsible handling of suspicious messages.

## 3. Main features

| Feature | Description |
|---|---|
| Email/message analysis | Accepts pasted email or message content. |
| URL analysis | Accepts a complete HTTP or HTTPS URL for server-side assessment. |
| Classification | Displays `phishing`, `suspicious` or `legitimate`. |
| Risk score | Displays a numeric score from 0 to 100. |
| Confidence | Displays the model's confidence as a percentage. |
| Indicators | Lists the reasons or signals returned by the analysis service. |
| Recommendations | Shows practical actions based on the result. |
| Responsive interface | Supports desktop, tablet and mobile layouts. |

## 4. User workflow

1. The user chooses **Email / message** or **Website URL**.
2. The user pastes the content to be checked.
3. The browser validates basic input requirements.
4. The browser sends the content to the configured backend endpoint.
5. The backend validates and processes the submission.
6. The backend performs the AI-assisted analysis and returns structured JSON.
7. The interface displays the classification, score, confidence, indicators and recommendations.

## 5. Front-end technology

The supplied front end is a single-page HTML document built with:

- **HTML5** for page structure and accessible controls.
- **CSS3** for the responsive layout, visual design and interface states.
- **Vanilla JavaScript** for tab selection, input validation, API requests and rendering results.
- **Fetch API** for communicating with the backend.

No front-end framework or package installation is required.

## 6. Backend integration contract

The front end currently sends a `POST` request to:

```text
/api/analyze
```

The endpoint is configured in the JavaScript near the end of `index.html`:

```js
const API_ENDPOINT = "/api/analyze";
```

Change this value if your backend uses another route.

### Request body

The browser sends JSON in this format:

```json
{
  "type": "email",
  "content": "The suspicious email or message text"
}
```

For URL analysis:

```json
{
  "type": "url",
  "content": "https://example.com/login"
}
```

The `type` field is either `email` or `url`.

### Expected response

Return a JSON object matching this structure:

```json
{
  "classification": "phishing",
  "risk_score": 87,
  "confidence": 0.94,
  "summary": "This message contains several indicators commonly associated with phishing.",
  "indicators": [
    "The sender identity appears inconsistent with the claimed organization.",
    "The message uses urgency to pressure the recipient.",
    "The link destination requires further verification."
  ],
  "recommendations": "Do not follow the link or provide sensitive information. Verify the request through the organization's official website or a known contact channel."
}
```

### Response field definitions

| Field | Type | Meaning |
|---|---|---|
| `classification` | String | `phishing`, `suspicious` or `legitimate`. |
| `risk_score` | Number | Estimated risk from 0 to 100. |
| `confidence` | Number | Model confidence, preferably between 0 and 1. |
| `summary` | String | Short explanation of the overall assessment. |
| `indicators` | Array of strings | Detected warning signs and supporting reasons. |
| `recommendations` | String | Safe next steps for the user. |

The front end treats risk score and confidence as separate values. Do not use confidence as a substitute for risk. Define and document your backend's scoring methodology.

## 7. Suggested backend responsibilities

The backend developer should handle:

1. Request validation and input-size limits.
2. Safe handling of untrusted user-submitted content.
3. AI provider communication and prompt construction.
4. Structured response validation before returning JSON.
5. Rate limiting and abuse prevention.
6. Error handling and appropriate logging.
7. Privacy-conscious retention and deletion policies.
8. Protection of API keys and other secrets.

### URL analysis security

A submitted URL is untrusted input. Do not automatically open it in the user's browser or fetch arbitrary URLs from the server.

If the backend performs URL inspection, protect it against server-side request forgery (SSRF), DNS rebinding and access to internal or private network addresses. Restrict protocols, validate resolved IP addresses, control redirects and enforce network egress rules. Consider using a reputable URL reputation service instead of directly visiting submitted destinations.

## 8. Legal framework for the Nigerian assignment

The project can be discussed in relation to the following Nigerian laws. The legal discussion below is an academic overview, not a legal opinion.

### Cybercrimes (Prohibition, Prevention, etc.) Act 2015, as amended in 2024

This is the main cybercrime legislation relevant to the project.

Potentially relevant provisions include:

- **Section 14 — Computer-related forgery:** relevant to fraudulent electronic representations or records.
- **Section 15 — Computer-related fraud:** relevant to fraudulent conduct involving computer systems.
- **Section 22 — Identity theft and impersonation:** relevant where an offender unlawfully uses another person's identity.

**Connection to PhishGuard:** Phishing messages can be used as a means of facilitating fraud, impersonation or identity-related offences. PhishGuard is a preventive awareness tool intended to help users recognize warning signs before they act on suspicious communications.

The detector does not determine criminal liability, identify an offender with certainty or replace law-enforcement investigation.

### Nigeria Data Protection Act 2023

A submitted email or message may contain personal data. The application and its backend should therefore consider lawful processing, transparency, data minimization, security safeguards, retention limits and applicable data-subject rights.

**Connection to PhishGuard:** The service should tell users what happens to submitted content, avoid collecting unnecessary personal data and protect information processed by the backend.

### Evidence Act 2011, as amended

Electronic communications and records may be relevant to investigations and court proceedings, subject to applicable evidentiary requirements.

**Connection to PhishGuard:** The result produced by an AI detector is an automated assessment, not conclusive proof of phishing or proof that a person committed an offence. Any evidence must be independently preserved, authenticated and assessed under applicable law.

> Verify the current consolidated legislation and exact statutory wording before submitting or presenting legal conclusions.

## 9. Limitations

- AI can produce false positives and false negatives.
- A legitimate-looking email can still be malicious.
- A low risk score does not guarantee that a URL or message is safe.
- A text-only analysis may not inspect the actual destination of a shortened or redirected link.
- The quality of results depends on the backend model, prompt, data and validation.
- The application is a decision-support and awareness tool, not a complete endpoint security product.

## 10. Responsible-use notice

Users should not submit passwords, one-time verification codes, private keys, authentication tokens or other secrets. The backend should minimize the collection and retention of personal data.

Users should verify unexpected requests through an independent trusted channel. They should not rely solely on an AI result before opening a link, transferring money or sharing sensitive information.

## 11. Running the front end

1. Save the supplied HTML file as `index.html`.
2. Serve it using a local development server or your web server.
3. Implement the `POST /api/analyze` endpoint in your backend.
4. Make sure the backend returns the documented JSON response.
5. If the front end and backend use different origins, configure CORS appropriately.
6. Test both email and URL modes, including invalid input and server errors.

For a quick static preview, open `index.html` in a modern browser. The interface will load, but analysis will not work until the backend endpoint is available.

## 12. Suggested project structure

```text
phishing-detector/
├── index.html
├── overview.md
├── README.md
├── assets/
│   ├── images/
│   └── icons/
└── backend/
    ├── routes/
    ├── services/
    └── ...
```

The `backend/` structure is illustrative; organize it according to the framework you choose.

## 13. Conclusion

PhishGuard demonstrates how an AI-assisted application can support phishing awareness and help users make more informed decisions about suspicious communications. By combining clear explanations, risk assessment and practical recommendations, the project translates cybersecurity concepts into a practical preventive tool.

Its effectiveness depends on secure backend implementation, responsible data handling, careful testing and users understanding that automated detection is helpful but not infallible.
