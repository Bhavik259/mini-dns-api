const express = require("express");
const {
  addRecord,
  listRecords,
  resolveHostname,
  deleteRecord,
  exportRecords,
  importRecords,
} = require("../controllers/dnsController");

const router = express.Router();

/**
 * @route   GET /api/dns/export
 * @desc    Export all DNS records
 */
router.get("/dns/export", exportRecords);

/**
 * @route   POST /api/dns/import
 * @desc    Import multiple DNS records in bulk
 */
router.post("/dns/import", importRecords);

/**
 * @route   POST /api/dns
 * @desc    Add a DNS record
 */
router.post("/dns", addRecord);

/**
 * @route   GET /api/dns/:hostname/records
 * @desc    List all records for a specific hostname
 */
router.get("/dns/:hostname/records", listRecords);

/**
 * @route   GET /api/dns/:hostname
 * @desc    Resolve a hostname to its A record(s)
 */
router.get("/dns/:hostname", resolveHostname);

/**
 * @route   DELETE /api/dns/:hostname
 * @desc    Delete a DNS record for a hostname
 */
router.delete("/dns/:hostname", deleteRecord);

module.exports = router;
