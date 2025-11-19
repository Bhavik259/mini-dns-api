require("dotenv").config();
const express = require("express");
const dnsRoutes = require("./routes/dnsRoutes");
const { startTTLJob } = require("./jobs/ttlJob");
const basicAuth = require("express-basic-auth");
const rateLimit = require("express-rate-limit");

const app = express();

// Middleware to parse incoming JSON
app.use(express.json());

// Authentication & Rate Limiting
if (process.env.NODE_ENV !== "test") {
  const { API_USERNAME, API_PASSWORD } = process.env;

  // Enable basic auth if credentials are provided
  if (API_USERNAME && API_PASSWORD) {
    app.use(
      basicAuth({
        users: { [API_USERNAME]: API_PASSWORD },
        challenge: true,
        unauthorizedResponse: () => ({
          message: "Access denied. Please provide valid API credentials.",
        }),
      })
    );
  } else {
    console.warn("API credentials missing — authentication is disabled");
  }

  // Apply rate limiting to prevent abuse
  const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000, // 1 minute
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100, // max 100 requests
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res
        .status(429)
        .json({ message: "Too many requests. Please try again later." });
    },
  });

  app.use(limiter);
}

// API Routes
app.use("/api", dnsRoutes);

// Background Job: TTL Expiration
startTTLJob();

// Start Server
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Mini DNS API listening on port ${PORT}`));
}

module.exports = app;
