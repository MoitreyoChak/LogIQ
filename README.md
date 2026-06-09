# LogIQ Observability Platform

LogIQ is an observability and alerting platform for software-engineering teams. Customer services send telemetry (logs, metrics, traces) into LogIQ via the OpenTelemetry Protocol (OTLP). The platform surfaces production anomalies as actionable alerts, lets engineers investigate raw logs behind those alerts, and lets them define custom analytical metrics on the same data stream.

## Repository Structure

- `api/`: Spring Boot Java backend
- `flink-job/`: Apache Flink stream processing jobs
- `frontend/`: React + Vite frontend
- `infra/`: Infrastructure definitions (Docker Compose, OpenTelemetry Collector config, Kafka topic setup, etc.)
- `tools/`: Utility scripts and testing tools

## Development

The development environment is fully Dockerized.

1. Ensure Docker and Docker Compose are installed.
2. Start the platform:
   ```bash
   docker compose up -d
   ```
3. Run the synthetic test producer (requires Python 3.9+):
   ```bash
   cd tools/otlp-test-producer
   pip install -r requirements.txt
   python producer.py
   ```
