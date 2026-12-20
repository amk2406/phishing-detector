
const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const { rateLimit } = require("express-rate-limit");

dotenv.config();

// Custom modules
const index = require("./routes/index");
const about = require("./routes/about");
const { AI } = require("./service/ai");

// Initialize AI once
const ai = new AI({
  apiKey: process.env.GROQ_API_KEY,
  model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
  temperature: 0.2,
  maxOutputTokens: 1024,
  systemInstruction: require("./service/instruction/phishing")
});

console.log("AI initialized with model:", ai.model);

const app = express();

// Paths
const PUBLIC_DIR = path.resolve("public");


// Middleware
app.set("trust proxy", true); // Trust reverse proxies (e.g., Vercel)
app.use(express.json({ limit: "32kb" }));

// Serve static files
app.use(express.static(path.join(PUBLIC_DIR, "static")));

// Attach AI to requests
app.use(ai.middleware());

// General request logging (avoid logging submitted content)
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

// API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: "Too many requests. Please try again later."
    });
  }
});

// Routes
app.get("/", index);
app.get("/about", about);
app.post(
  "/api/analyze",
  apiLimiter,
  require("./service/validate-body"),
  async (req, res, next) => {
    try {
      const { content, type } = req.validated;

      const result = await req.ai.analyzePhishing(content, type);
  
      res.json({
        success: true,
        data: result
      });

    } catch (error) {
      console.log("\n========== GROQ ERROR ==========");
      console.error(error);
      console.log("=================================\n");
      next(error);
    }
  }
);

// 404 handler
app.use((req, res) => {
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(404).json({
      success: false,
      error: "API endpoint not found."
    });
  }

  if (req.method === "GET") {
    return res.status(404).sendFile(
      path.join(PUBLIC_DIR, "404.html")
    );
  }

  return res.status(404).json({
    success: false,
    error: "Resource not found."
  });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error("Application error:", err);

  if (res.headersSent) {
    return next(err);
  }

  const status = Number(err.statusCode || err.status);

  const httpStatus =
    Number.isInteger(status) && status >= 400 && status <= 599
      ? status
      : 500;

  // API errors always return JSON
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(httpStatus).json({
      success: false,
      error:
        httpStatus === 500
          ? "Internal server error."
          : err.message
    });
  }

  // Website errors
  if (req.method === "GET" && httpStatus === 500) {
    return res.status(500).sendFile(
      path.join(PUBLIC_DIR, "500.html")
    );
  }

  return res.status(httpStatus).send("Request failed.");
});

// Export app for Vercel or other hosting platforms
module.exports = app;

// Start local server
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
