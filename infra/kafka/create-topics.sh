#!/bin/bash
set -e

echo "Waiting for Kafka to be ready..."
cub kafka-ready -b kafka:29092 1 20 || sleep 10

kafka-topics --bootstrap-server kafka:29092 --create --if-not-exists --topic raw-logs --partitions 2 --replication-factor 1 --config retention.ms=604800000 --config cleanup.policy=delete
kafka-topics --bootstrap-server kafka:29092 --create --if-not-exists --topic raw-traces --partitions 2 --replication-factor 1 --config retention.ms=259200000 --config cleanup.policy=delete
kafka-topics --bootstrap-server kafka:29092 --create --if-not-exists --topic raw-metrics --partitions 2 --replication-factor 1 --config retention.ms=604800000 --config cleanup.policy=delete
kafka-topics --bootstrap-server kafka:29092 --create --if-not-exists --topic logs-invalid --partitions 1 --replication-factor 1 --config retention.ms=2592000000 --config cleanup.policy=delete
kafka-topics --bootstrap-server kafka:29092 --create --if-not-exists --topic rule-updates --partitions 1 --replication-factor 1 --config cleanup.policy=compact
echo "Kafka topics created successfully."
