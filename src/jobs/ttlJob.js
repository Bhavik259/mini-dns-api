const dnsService = require("../services/dnsService");

// Set interval for TTL expiration job (default: 60,000ms = 1 minute)
const INTERVAL_MS = process.env.JOB_INTERVAL_MS
  ? parseInt(process.env.JOB_INTERVAL_MS, 10)
  : 60000;

let intervalRef = null;

/**
 * Periodically invokes DNS record cleanup based on TTL expiration.
 * Removes expired records from the in-memory store.
 */
function startTTLJob() {
  intervalRef = setInterval(() => {
    dnsService.expireRecords();
  }, INTERVAL_MS);

  console.log(`TTL cleanup job scheduled every ${INTERVAL_MS / 1000}s`);
}

/**
 * Stops the running TTL cleanup interval.
 * Useful for graceful shutdowns and Jest tests.
 */
function stopTTLJob() {
  if (intervalRef) {
    clearInterval(intervalRef);
    intervalRef = null;
    console.log("TTL cleanup job stopped.");
  }
}

module.exports = { startTTLJob, stopTTLJob };
