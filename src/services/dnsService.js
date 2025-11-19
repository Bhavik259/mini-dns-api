const { conflict, notFound } = require("../utils/errors");

// ✅ In-memory DNS store: Map<hostname, Record[]>
const store = new Map();

/**
 * Add a DNS record to the store
 * @param {Object} record - The DNS record to add
 * @throws {Error} Conflict or Validation errors
 */
function addRecord({ type, hostname, value, ttl }) {
  const existing = store.get(hostname) || [];

  // Prevent CNAME with existing records
  if (type === "CNAME" && existing.length) {
    throw conflict("Cannot add CNAME when other records exist");
  }

  // Prevent A record if CNAME already exists
  if (type === "A" && existing.some((r) => r.type === "CNAME")) {
    throw conflict("Cannot add A record when CNAME exists");
  }

  // Prevent duplicates
  if (existing.some((r) => r.type === type && r.value === value)) {
    throw conflict("Record already exists");
  }

  const createdAt = new Date();
  const record = { type, hostname, value, createdAt };

  if (ttl) {
    record.ttl = ttl;
    record.expiresAt = new Date(createdAt.getTime() + ttl * 1000);
  }

  store.set(hostname, [...existing, record]);
  return record;
}

/**
 * List all records for a given hostname
 */
function listRecords(hostname) {
  return store.get(hostname) || [];
}

/**
 * Resolve a hostname to its A records following CNAME chains
 * @throws {Error} on loop detection or missing A records
 */
function resolve(hostname) {
  const initial = store.get(hostname) || [];
  const firstCname = initial.find((r) => r.type === "CNAME");
  const initialType = firstCname ? "CNAME" : "A";
  const initialPointsTo = firstCname?.value;

  const visited = new Set();
  let current = hostname;

  while (true) {
    if (visited.has(current)) {
      throw notFound("CNAME loop detected");
    }
    visited.add(current);

    const records = store.get(current) || [];
    const cname = records.find((r) => r.type === "CNAME");

    if (cname) {
      current = cname.value;
      continue;
    }

    const aRecords = records.filter((r) => r.type === "A");
    if (!aRecords.length) {
      throw notFound("No A records found for resolution");
    }

    return {
      recordType: initialType,
      pointsTo: initialPointsTo,
      resolvedIps: aRecords.map((r) => r.value),
    };
  }
}

/**
 * Delete a specific record by hostname, type, and value
 */
function deleteRecord(hostname, type, value) {
  const existing = store.get(hostname);
  if (!existing) throw notFound("Hostname not found");

  const filtered = existing.filter(
    (r) => !(r.type === type && r.value === value)
  );

  if (filtered.length === existing.length) {
    throw notFound("Record not found");
  }

  store.set(hostname, filtered);
}

/**
 * Remove expired records based on TTL
 */
function expireRecords() {
  const now = Date.now();
  for (const [host, records] of store.entries()) {
    const alive = records.filter(
      (r) => !r.expiresAt || r.expiresAt.getTime() > now
    );
    if (alive.length !== records.length) {
      store.set(host, alive);
    }
  }
}

/**
 * Export all DNS records in a flat array
 */
function exportAll() {
  const result = [];
  for (const [hostname, records] of store.entries()) {
    records.forEach((r) => result.push({ ...r }));
  }
  return result;
}

/**
 * Clear all records from the store
 */
function clearAll() {
  store.clear();
}

module.exports = {
  addRecord,
  listRecords,
  resolve,
  deleteRecord,
  expireRecords,
  exportAll,
  clearAll,
};
