# Mini DNS API

A lightweight DNS record management service built with Node.js and Express, featuring real-world DNS constraints (A/CNAME), TTL expiration, Redis-powered asynchronous DNS query logging, bulk import/export, Basic Auth, rate limiting, Docker support, and full test coverage.

---

## 📦 Project Structure

MINI-DNS-API/  
├── logs/ # DNS query logs from Redis subscriber  
├── src/  
│ ├── controllers/ # HTTP request handlers  
│ ├── jobs/ # Background jobs (TTL cleanup, Redis subscriber)  
│ ├── routes/ # Express route definitions  
│ ├── services/ # Core DNS logic and in-memory store  
│ ├── utils/ # Validation schemas & error helpers  
│ └── server.js # App entrypoint  
├── tests/ # Jest + Supertest test suite  
├── .env.example # Template for required env variables  
├── docker-compose.yml # Docker Compose setup (API, Redis, subscriber)  
├── Dockerfile # Docker build for the API  
└── README.md # Project documentation (this file)

---

## 🚀 Setup Instructions

### Prerequisites

- Node.js ≥ 18 & npm
- Docker & Docker Compose (for containerized setup)

### 1. Clone the repository

```
git clone https://github.com/bhavik786/mini-dns-api.git
cd mini-dns-api
```

### 2. Configure your environment

```
cp .env.example .env
```

Then edit .env and set:

PORT=3000  
API_USERNAME=username  
API_PASSWORD=password  
RATE_LIMIT_WINDOW_MS=60000  
RATE_LIMIT_MAX=100  
REDIS_HOST=(For Docker - redis | For Local - 127.0.0.1)  
REDIS_PORT=6379  
JOB_INTERVAL_MS=60000

### 3A. Run locally

```
npm install
npm start
node src/jobs/redisSubscriber.js
```

- App listens on ```http://localhost:${PORT}``` (default ```3000```)
- Redis subscriber will log DNS query events to: ```logs/redis-dns-queries.log```
### 3B. Run with Docker

```
docker-compose up --build
```

- Services started:

  - `app` → Express API on port ```3000```

  - `redis` → Redis server on port ```6379```

  - `subscriber` → Redis pub/sub logger writing to `logs/redis-dns-queries.log`

### 4. Run tests

```
npm test
```

- Skips auth & rate-limit in `NODE_ENV=test`.

### API Endpoints

All endpoints require HTTP Basic Auth unless `NODE_ENV=test`.

### 1. Add DNS Record

```
POST /api/dns
```

```
Body:
{
  "type": "A" | "CNAME",
  "hostname": "example.com",
  "value": "1.2.3.4" | "target.com",
  "ttl": 60  // optional
}

Success (201): { "type": "A", "hostname": "example.com", "value": "1.2.3.4", "createdAt": "..." }

```

2. List Records

```
GET /api/dns/:hostname/records
```

```
Success (200):
{
  "hostname": "example.com",
  "records": [
    { "type": "A", "value": "1.2.3.4" },
    ...
  ]
}
```

3. Resolve Hostname

```
GET /api/dns/:hostname
```

```
Success (200):
{
  "hostname": "alias.example.com",
  "recordType": "CNAME",
  "pointsTo": "example.com",
  "resolvedIps": ["1.2.3.4"]
}

```

4. Delete Record

```
DELETE /api/dns/:hostname?type=A&value=1.2.3.4
```

```
Success (200): { "message": "Record deleted" }
```

5. Export All Records

```
GET /api/dns/export
```

```
Success (200):
{
  "records": [
    { "type": "A", "hostname": "example.com", "value": "1.2.3.4", "createdAt": "..." },
    ...
  ]
}
```

6. Bulk Import Records

```
POST /api/dns/import
```

```
Body:
[
  { "type": "A", "hostname": "one.local", "value": "1.1.1.1" },
  { "type": "A", "hostname": "dup.local", "value": "1.1.1.1" }
]


Success (207 Multi-Status):
{
  "results": [
    {
      "type": "A",
      "hostname": "one.local",
      "value": "1.1.1.1",
      "status": "success"
    },
    {
      "type": "A",
      "hostname": "dup.local",
      "value": "1.1.1.1",
      "status": "error",
      "message": "Record already exists"
    }
  ]
}

```

### API Documentation

You can explore and test the Mini DNS API using the Postman collection below:

[View Postman Docs](https://documenter.getpostman.com/view/44723890/2sB2j7d9Gn)

This includes ready-to-use requests for all major endpoints like add, resolve, delete, export, and bulk import DNS records. Authentication and sample payloads are also pre-configured for quick testing.

### Implementation Decisions

- **In-Memory Map Store:** Simple and fast for a small-scale or single-instance service; easy to migrate to Redis or a DB later.

- **TTL Expiration Job:** setInterval background task removes expired records without blocking API.

- **Redis Pub/Sub Logging:** Asynchronous, non-blocking logging of every DNS resolve to a file via a subscriber container.

- **Bulk Import/Export:** Simplifies migrations and backups via JSON payloads.

- **Basic Auth & Rate Limiting:** express-basic-auth + express-rate-limit protect API from unauthorized or abusive usage.

- **Dockerized:** Devs can launch everything with `docker-compose up --build`.

- **Comprehensive Tests:** Jest + Supertest cover all DNS behaviors, edge cases, and API routes.

### AI Tool Usage

To speed up development and focus more on the core logic, I used ChatGPT-4 as a productivity assistant during the project. Here’s how it contributed:

- **Boilerplate Cleanup:** Helped streamline common Express patterns for routes and controllers, saving time on repetitive setup.

- **Validation & Errors:** Assisted in drafting Joi validation schemas and reusable error-handling logic for edge cases.

- **Redis Pub/Sub:** Guided the setup for async DNS logging using Redis pub/sub, especially the subscriber-side logic.

- **Test Coverage:** Suggested realistic test scenarios and structure using Jest and Supertest to ensure the app behaves as expected.

- **Docs & Clarity:** Helped shape this README for better structure and explanation of endpoints.

- **Docker & .env:** Provided insights for setting up Dockerfiles, Docker Compose, and environment configuration.

### Thank You

Thank you for taking the time to explore the Mini DNS API project. Whether you're reviewing the code, running it locally, or contributing ideas—your interest is truly appreciated.
If this project helped or inspired you, feel free to ⭐️ the repo and share your feedback. Happy coding!
