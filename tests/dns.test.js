const request = require("supertest");
const app = require("../src/server");
const dnsService = require("../src/services/dnsService");
const { redis } = require("../src/controllers/dnsController");
const { stopTTLJob } = require("../src/jobs/ttlJob");

// Integration tests for Mini DNS API – Enforcing realistic DNS constraints and behaviors
describe("Mini DNS API – Realistic DNS Constraints", () => {
  beforeEach(() => dnsService.clearAll());

  /**
   * Test 1 – Full A record CRUD cycle
   */
  test("adds, lists, resolves, and deletes an A record", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "test.local", value: "1.2.3.4", ttl: 5 })
      .expect(201);

    const listRes = await request(app)
      .get("/api/dns/test.local/records")
      .expect(200);
    expect(listRes.body.records).toEqual([{ type: "A", value: "1.2.3.4" }]);

    const resolveRes = await request(app)
      .get("/api/dns/test.local")
      .expect(200);
    expect(resolveRes.body.resolvedIps).toEqual(["1.2.3.4"]);
    expect(resolveRes.body.recordType).toBe("A");

    await request(app)
      .delete("/api/dns/test.local")
      .query({ type: "A", value: "1.2.3.4" })
      .expect(200, { message: "Record deleted" });
  });

  /**
   * Test 2 – Allow multiple A records on a hostname
   */
  test("allows multiple A records on the same hostname", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "multi.local", value: "10.0.0.1" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "multi.local", value: "10.0.0.2" })
      .expect(201);

    const res = await request(app)
      .get("/api/dns/multi.local/records")
      .expect(200);
    expect(res.body.records).toEqual(
      expect.arrayContaining([
        { type: "A", value: "10.0.0.1" },
        { type: "A", value: "10.0.0.2" },
      ])
    );
  });

  /**
   * Test 3 – Prevent duplicate records
   */
  test("prevents duplicate A records", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "dup.local", value: "1.1.1.1" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "dup.local", value: "1.1.1.1" })
      .expect(409);
  });

  /**
   * Tests 4–6 – Enforce CNAME exclusivity rules
   */
  test("prevents adding CNAME when A records exist", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "conflict.local", value: "2.2.2.2" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({
        type: "CNAME",
        hostname: "conflict.local",
        value: "target.local",
      })
      .expect(409);
  });

  test("prevents adding A record when a CNAME exists", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "alias.local", value: "target.local" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "alias.local", value: "3.3.3.3" })
      .expect(409);
  });

  test("prevents multiple CNAME records on the same hostname", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "cn.local", value: "one.local" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "cn.local", value: "two.local" })
      .expect(409);
  });

  /**
   * Test 7 – Resolve nested CNAMEs
   */
  test("resolves chained CNAME records correctly", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "base.local", value: "5.5.5.5" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "alias1.local", value: "base.local" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "alias2.local", value: "alias1.local" })
      .expect(201);

    const res = await request(app).get("/api/dns/alias2.local").expect(200);
    expect(res.body.recordType).toBe("CNAME");
    expect(res.body.pointsTo).toBe("alias1.local");
    expect(res.body.resolvedIps).toEqual(["5.5.5.5"]);
  });

  /**
   * Test 8 – Detect circular CNAMEs
   */
  test("detects and rejects CNAME loops", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "A.local", value: "B.local" })
      .expect(201);
    await request(app)
      .post("/api/dns")
      .send({ type: "CNAME", hostname: "B.local", value: "A.local" })
      .expect(201);
    const res = await request(app).get("/api/dns/A.local").expect(404);
    expect(res.body.message).toBe("CNAME loop detected");
  });

  /**
   * Tests 9–11 – Input validation
   */
  test("returns 400 when required fields are missing", async () => {
    await request(app)
      .post("/api/dns")
      .send({ hostname: "no.type.local", value: "1.1.1.1" })
      .expect(400);
  });

  test("returns 400 for invalid hostname format", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "bad@@host", value: "1.2.3.4" })
      .expect(400);
  });

  test("returns 400 for invalid IPv4 address", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "valid.local", value: "999.999.999.999" })
      .expect(400);
  });

  /**
   * Tests 12–13 – Deletion edge cases
   */
  test("returns 404 when deleting a record on unknown hostname", async () => {
    const res = await request(app)
      .delete("/api/dns/unknown.local")
      .query({ type: "A", value: "1.2.3.4" })
      .expect(404);
    expect(res.body.message).toBe("Hostname not found");
  });

  test("returns 404 when deleting a non-existent record", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "to.del.local", value: "7.7.7.7" })
      .expect(201);
    const res = await request(app)
      .delete("/api/dns/to.del.local")
      .query({ type: "A", value: "9.9.9.9" })
      .expect(404);
    expect(res.body.message).toBe("Record not found");
  });

  /**
   * Test 14 – Resolution of unknown hostname
   */
  test("returns 404 when resolving a non-existent hostname", async () => {
    const res = await request(app).get("/api/dns/ghost.local").expect(404);
    expect(res.body.message).toBe("No A records found for resolution");
  });

  /**
   * Test 15 – Export existing DNS records
   */
  test("exports all DNS records", async () => {
    await request(app)
      .post("/api/dns")
      .send({ type: "A", hostname: "export.local", value: "4.4.4.4" })
      .expect(201);
    const res = await request(app).get("/api/dns/export").expect(200);
    expect(res.body.records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "A",
          hostname: "export.local",
          value: "4.4.4.4",
        }),
      ])
    );
  });

  /**
   * Test 16 – Import multiple DNS records
   */
  test("imports multiple DNS records", async () => {
    const importData = [
      { type: "A", hostname: "import1.local", value: "8.8.8.8" },
      { type: "A", hostname: "import2.local", value: "9.9.9.9" },
    ];

    const res = await request(app)
      .post("/api/dns/import")
      .send(importData)
      .expect(207);
    expect(Array.isArray(res.body.results)).toBe(true);
    expect(res.body.results.length).toBe(2);

    res.body.results.forEach((r) => {
      expect(r.status).toBe("success");
      expect(["import1.local", "import2.local"]).toContain(r.hostname);
    });

    const check1 = await request(app).get("/api/dns/import1.local").expect(200);
    const check2 = await request(app).get("/api/dns/import2.local").expect(200);
    expect(check1.body.resolvedIps).toContain("8.8.8.8");
    expect(check2.body.resolvedIps).toContain("9.9.9.9");
  });

  // 🔚 Cleanup resources after all tests

  afterAll(async () => {
    stopTTLJob(); // Stop TTL interval to avoid open handle
    await redis.quit(); // Cleanly close Redis connection
  });
});
