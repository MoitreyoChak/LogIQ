# Quickstart: Local Development for LogIQ MVP

The development environment is fully Dockerized, bringing up all backend services, processors, stores, and the frontend in one command.

## Prerequisites
- Docker & Docker Compose
- Java 17+ (for backend/Flink development)
- Node.js 20+ (for frontend development)

## Bringing up the stack

1. Clone the repository and navigate to the project root:
   ```bash
   git clone <repo>
   cd logiq
   ```

2. Start the entire platform via Docker Compose:
   ```bash
   docker compose up -d
   ```
   *This brings up: OTel Collector, Kafka, Kafka-init, Flink JobManager, Flink TaskManagers, Elasticsearch, ClickHouse, PostgreSQL, API, and Frontend.*

3. Seed demo data:
   ```bash
   ./scripts/seed-demo-data.sh
   ```
   *This script creates a sample user, service, API key, and some rules to populate the environment.*

4. Access the UI:
   Open [http://localhost:3000](http://localhost:3000) in your browser.

Within 30 seconds of stack startup, the demo user is logged in automatically (via stub auth) and seed alerts will appear as the test producer emits sample telemetry into the Collector.
