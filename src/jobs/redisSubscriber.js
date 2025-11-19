const Redis = require("ioredis");
const fs = require("fs");
const path = require("path");

// Redis connection setup with fallback to localhost
const redis = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT, 10) || 6379,
});

// Log file path where DNS query logs will be saved
const logFilePath = path.join(__dirname, "../../logs/redis-dns-queries.log");

// Ensure logs directory exists
fs.mkdirSync(path.dirname(logFilePath), { recursive: true });

/**
 * Subscribe to 'dns_queries' channel for logging incoming DNS query events
 */
redis.subscribe("dns_queries", (err, count) => {
  if (err) {
    console.error("Redis subscription failed:", err.message);
  } else {
    console.log(`Subscribed to Redis channel: dns_queries`);
  }
});

/**
 * Handler for incoming messages from Redis Pub/Sub
 * Logs each DNS resolution query to a file
 */
redis.on("message", (channel, message) => {
  try {
    const log = JSON.parse(message);
    const line = `${log.timestamp} | ${log.hostname} -> ${log.resolvedIps.join(
      ","
    )}\n`;

    // Append to log file
    fs.appendFileSync(logFilePath, line);

    // Optional: also log to console
    console.log("DNS Log:", line.trim());
  } catch (err) {
    console.error("Failed to log DNS query:", err.message);
  }
});
