package io.logiq.flink;

import io.logiq.flink.alert.AlertEvaluator;
import io.logiq.flink.deser.LogEvent;
import io.logiq.flink.deser.OtlpToLogEventMapper;
import io.logiq.flink.deser.SpanEvent;
import io.logiq.flink.deser.OtlpToSpanMapper;
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.functions.MapFunction;
import org.apache.flink.api.common.serialization.SimpleStringSchema;
import org.apache.flink.connector.base.DeliveryGuarantee;
import org.apache.flink.connector.elasticsearch.sink.Elasticsearch7SinkBuilder;
import org.apache.flink.connector.jdbc.JdbcConnectionOptions;
import org.apache.flink.connector.jdbc.JdbcExecutionOptions;
import org.apache.flink.connector.jdbc.JdbcSink;
import org.apache.flink.connector.kafka.source.KafkaSource;
import org.apache.flink.connector.kafka.source.enumerator.initializer.OffsetsInitializer;
import org.apache.flink.streaming.api.datastream.BroadcastStream;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.http.HttpHost;
import org.elasticsearch.action.index.IndexRequest;
import org.elasticsearch.client.Requests;
import com.fasterxml.jackson.databind.ObjectMapper;

import io.logiq.flink.telemetry.TelemetryAggregator;
import io.logiq.flink.telemetry.TelemetryEvent;
import io.logiq.flink.telemetry.TelemetryWindowFunction;
import org.apache.flink.streaming.api.windowing.assigners.TumblingEventTimeWindows;
import org.apache.flink.streaming.api.windowing.time.Time;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

public class LogIQJob {
    public static void main(String[] args) throws Exception {
        final StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();
        
        String kafkaBrokers = System.getenv().getOrDefault("KAFKA_BROKERS", "kafka:29092");
        String esHost = System.getenv().getOrDefault("ES_HOST", "elasticsearch");
        int esPort = Integer.parseInt(System.getenv().getOrDefault("ES_PORT", "9200"));
        String pgUrl = System.getenv().getOrDefault("PG_URL", "jdbc:postgresql://postgres:5432/logiq");
        String pgUser = System.getenv().getOrDefault("PG_USER", "logiq");
        String pgPass = System.getenv().getOrDefault("PG_PASS", "logiq_password");
        String chUrl = System.getenv().getOrDefault("CH_URL", "jdbc:clickhouse://clickhouse:8123/default");
        String chUser = System.getenv().getOrDefault("CH_USER", "default");
        String chPass = System.getenv().getOrDefault("CH_PASS", "");

        // 1. Raw Logs Source
        KafkaSource<byte[]> rawLogsSource = KafkaSource.<byte[]>builder()
                .setBootstrapServers(kafkaBrokers)
                .setTopics("raw-logs")
                .setGroupId("logiq-flink-group")
                .setStartingOffsets(OffsetsInitializer.earliest())
                .setValueOnlyDeserializer(new org.apache.flink.api.common.serialization.AbstractDeserializationSchema<byte[]>() {
                    @Override
                    public byte[] deserialize(byte[] message) {
                        return message;
                    }
                })
                .build();

        DataStream<LogEvent> logEvents = env.fromSource(rawLogsSource, WatermarkStrategy.noWatermarks(), "Kafka Raw Logs")
                .flatMap(new OtlpToLogEventMapper())
                .assignTimestampsAndWatermarks(WatermarkStrategy.<LogEvent>forBoundedOutOfOrderness(Duration.ofSeconds(5))
                        .withTimestampAssigner((event, timestamp) -> event.timestampMs));

        // PIPELINE 1: Logs to Elasticsearch
        logEvents.sinkTo(
            new Elasticsearch7SinkBuilder<LogEvent>()
                .setBulkFlushMaxActions(100)
                .setHosts(new HttpHost(esHost, esPort, "http"))
                .setEmitter((element, context, indexer) -> {
                    Map<String, Object> json = new HashMap<>();
                    json.put("timestampMs", element.timestampMs);
                    json.put("tenantId", element.tenantId);
                    json.put("service", element.service);
                    json.put("severity", element.severity);
                    json.put("message", element.message);
                    json.put("attributes", element.attributes);
                    if (element.traceId != null && !element.traceId.isEmpty()) {
                        json.put("trace_id", element.traceId);
                    }
                    if (element.spanId != null && !element.spanId.isEmpty()) {
                        json.put("span_id", element.spanId);
                    }
                    
                    IndexRequest request = Requests.indexRequest("logs-logiq")
                        .source(json);
                    indexer.add(request);
                })
                .build()
        ).name("ES Logs Sink");

        // PIPELINE 2: Logs to ClickHouse Telemetry (RED Metrics)
        DataStream<TelemetryEvent> telemetryStream = logEvents
                .keyBy(e -> e.tenantId + "_" + e.service)
                .window(TumblingEventTimeWindows.of(Time.seconds(30)))
                .aggregate(new TelemetryAggregator(), new TelemetryWindowFunction());

        telemetryStream.addSink(JdbcSink.sink(
                "INSERT INTO telemetry (timestamp, tenant_id, service, latency_ms, status_code, error_count, request_count) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (statement, event) -> {
                    statement.setTimestamp(1, new java.sql.Timestamp(event.timestampMs));
                    statement.setLong(2, event.tenantId);
                    statement.setString(3, event.service);
                    statement.setInt(4, event.latencyMs);
                    statement.setInt(5, event.statusCode);
                    statement.setInt(6, event.errorCount);
                    statement.setInt(7, event.requestCount);
                },
                JdbcExecutionOptions.builder()
                        .withBatchSize(100)
                        .withBatchIntervalMs(1000)
                        .withMaxRetries(3)
                        .build(),
                new JdbcConnectionOptions.JdbcConnectionOptionsBuilder()
                        .withUrl(chUrl)
                        .withDriverName("com.clickhouse.jdbc.ClickHouseDriver")
                        .withUsername(chUser)
                        .withPassword(chPass)
                        .build()
        )).name("ClickHouse Telemetry Sink");

        // PIPELINE 3: Alerts
        // Broadcast Rules Source
        KafkaSource<String> ruleUpdatesSource = KafkaSource.<String>builder()
                .setBootstrapServers(kafkaBrokers)
                .setTopics("rule-updates")
                .setGroupId("logiq-flink-rules-group")
                .setStartingOffsets(OffsetsInitializer.earliest())
                .setValueOnlyDeserializer(new SimpleStringSchema())
                .build();

        BroadcastStream<String> ruleBroadcastStream = env.fromSource(ruleUpdatesSource, WatermarkStrategy.noWatermarks(), "Kafka Rule Updates")
                .broadcast(AlertEvaluator.RULE_STATE_DESCRIPTOR);

        DataStream<String> alerts = logEvents
                .keyBy(e -> e.tenantId + "_" + e.service)
                .connect(ruleBroadcastStream)
                .process(new AlertEvaluator());

        // Sink Alerts to Postgres
        alerts.addSink(JdbcSink.sink(
                "INSERT INTO alerts (rule_id, tenant_id, service, severity, status, created_at, summary) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (statement, alertJson) -> {
                    try {
                        ObjectMapper mapper = new ObjectMapper();
                        com.fasterxml.jackson.databind.JsonNode node = mapper.readTree(alertJson);
                        statement.setLong(1, node.get("rule_id").asLong());
                        statement.setLong(2, node.get("tenant_id").asLong());
                        statement.setString(3, node.get("service").asText());
                        statement.setString(4, node.get("severity").asText());
                        statement.setString(5, node.get("status").asText());
                        statement.setLong(6, node.get("created_at").asLong());
                        statement.setString(7, node.get("summary").asText());
                    } catch (Exception e) {
                        throw new RuntimeException("Failed to parse alert json", e);
                    }
                },
                JdbcExecutionOptions.builder()
                        .withBatchSize(100)
                        .withBatchIntervalMs(200)
                        .withMaxRetries(5)
                        .build(),
                new JdbcConnectionOptions.JdbcConnectionOptionsBuilder()
                        .withUrl(pgUrl)
                        .withDriverName("org.postgresql.Driver")
                        .withUsername(pgUser)
                        .withPassword(pgPass)
                        .build()
        )).name("Postgres Alerts Sink");

        // PIPELINE 4: Traces to ClickHouse
        KafkaSource<byte[]> rawTracesSource = KafkaSource.<byte[]>builder()
                .setBootstrapServers(kafkaBrokers)
                .setTopics("raw-traces")
                .setGroupId("logiq-flink-traces-group")
                .setStartingOffsets(OffsetsInitializer.earliest())
                .setValueOnlyDeserializer(new org.apache.flink.api.common.serialization.AbstractDeserializationSchema<byte[]>() {
                    @Override
                    public byte[] deserialize(byte[] message) {
                        return message;
                    }
                })
                .build();

        DataStream<SpanEvent> spanEvents = env.fromSource(rawTracesSource, WatermarkStrategy.noWatermarks(), "Kafka Raw Traces")
                .flatMap(new OtlpToSpanMapper());

        spanEvents.addSink(JdbcSink.sink(
                "INSERT INTO traces (trace_id, span_id, parent_span_id, tenant_id, service, operation_name, start_time, duration_ms, status_code, status_message, attributes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (statement, event) -> {
                    statement.setString(1, event.traceId);
                    statement.setString(2, event.spanId);
                    statement.setString(3, event.parentSpanId);
                    statement.setLong(4, event.tenantId);
                    statement.setString(5, event.service);
                    statement.setString(6, event.operationName);
                    statement.setTimestamp(7, new java.sql.Timestamp(event.startTimeMs));
                    statement.setLong(8, event.durationMs);
                    statement.setInt(9, event.statusCode);
                    statement.setString(10, event.statusMessage);
                    
                    try {
                        statement.setString(11, new ObjectMapper().writeValueAsString(event.attributes));
                    } catch (Exception e) {
                        statement.setString(11, "{}");
                    }
                },
                JdbcExecutionOptions.builder()
                        .withBatchSize(100)
                        .withBatchIntervalMs(1000)
                        .withMaxRetries(3)
                        .build(),
                new JdbcConnectionOptions.JdbcConnectionOptionsBuilder()
                        .withUrl(chUrl)
                        .withDriverName("com.clickhouse.jdbc.ClickHouseDriver")
                        .withUsername(chUser)
                        .withPassword(chPass)
                        .build()
        )).name("ClickHouse Traces Sink");

        env.execute("LogIQ Stream Processor");
    }
}
