const dnsService = require("../services/dnsService");
const { addRecordSchema } = require("../utils/validation");
const { conflict, notFound } = require("../utils/errors");

const Redis = require("ioredis");
const redis = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT, 10) || 6379,
});

/**
 * Add a single DNS record (A or CNAME)
 * Validates input and handles duplicate/conflict errors
 */
exports.addRecord = (req, res) => {
  const { error, value } = addRecordSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.message });

  try {
    const record = dnsService.addRecord(value);
    return res.status(201).json(record);
  } catch (err) {
    return res.status(409).json({ message: err.message });
  }
};

/**
 * List all records for a given hostname
 * Strips internal metadata before returning
 */
exports.listRecords = (req, res) => {
  const { hostname } = req.params;
  const records = dnsService.listRecords(hostname).map((r) => ({
    type: r.type,
    value: r.value,
  }));
  return res.json({ hostname, records });
};

/**
 * Resolve a hostname to final A record(s)
 * Publishes DNS query logs asynchronously via Redis Pub/Sub
 */
exports.resolveHostname = (req, res) => {
  const { hostname } = req.params;

  try {
    const result = dnsService.resolve(hostname);

    // 🔁 Async Redis logging for analytics
    redis.publish(
      "dns_queries",
      JSON.stringify({
        timestamp: new Date().toISOString(),
        hostname,
        resolvedIps: result.resolvedIps,
      })
    );

    return res.json({ hostname, ...result });
  } catch (err) {
    return res.status(404).json({ message: err.message });
  }
};

/**
 * Delete a specific DNS record by hostname, type, and value
 */
exports.deleteRecord = (req, res) => {
  const { hostname } = req.params;
  const { type, value } = req.query;

  if (!type || !value) {
    return res
      .status(400)
      .json({ message: "type and value query parameters are required" });
  }

  try {
    dnsService.deleteRecord(hostname, type, value);
    return res.json({ message: "Record deleted" });
  } catch (err) {
    return res.status(404).json({ message: err.message });
  }
};

/**
 * Export all records currently in memory
 */
exports.exportRecords = (req, res) => {
  const allRecords = dnsService.exportAll();
  return res.status(200).json({ records: allRecords });
};

/**
 * Bulk import records (with validation and partial failure handling)
 */
exports.importRecords = (req, res) => {
  const records = req.body;

  if (!Array.isArray(records)) {
    return res
      .status(400)
      .json({ message: "Invalid input format. Expected an array of records." });
  }

  const results = [];

  records.forEach((record) => {
    const { error, value } = addRecordSchema.validate(record);
    if (error) {
      results.push({ ...record, status: "error", message: error.message });
      return;
    }

    try {
      dnsService.addRecord(value);
      results.push({ ...record, status: "success" });
    } catch (err) {
      results.push({ ...record, status: "error", message: err.message });
    }
  });

  return res.status(207).json({ results }); // Multi-Status for mixed results
};

// Exporting Redis
module.exports.redis = redis; // 👈 export it at the bottom
