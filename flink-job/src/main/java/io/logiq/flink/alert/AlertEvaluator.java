package io.logiq.flink.alert;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.logiq.flink.deser.LogEvent;
import org.apache.flink.api.common.state.MapState;
import org.apache.flink.api.common.state.MapStateDescriptor;
import org.apache.flink.api.common.state.ValueState;
import org.apache.flink.api.common.state.ValueStateDescriptor;
import org.apache.flink.api.common.typeinfo.Types;
import org.apache.flink.configuration.Configuration;
import org.apache.flink.streaming.api.functions.co.KeyedBroadcastProcessFunction;
import org.apache.flink.util.Collector;

import java.util.Map;

public class AlertEvaluator extends KeyedBroadcastProcessFunction<String, LogEvent, String, String> {

    public static final MapStateDescriptor<Long, String> RULE_STATE_DESCRIPTOR =
            new MapStateDescriptor<>("RulesBroadcastState", Types.LONG, Types.STRING);

    private transient ValueState<WindowAccumulator> windowState;
    private transient ValueState<WindowAccumulator> previousWindowState;
    private transient MapState<Long, Long> cooldownState;
    private transient ObjectMapper mapper;

    @Override
    public void open(Configuration parameters) throws Exception {
        windowState = getRuntimeContext().getState(new ValueStateDescriptor<>("windowState", WindowAccumulator.class));
        previousWindowState = getRuntimeContext().getState(new ValueStateDescriptor<>("previousWindowState", WindowAccumulator.class));
        cooldownState = getRuntimeContext().getMapState(new MapStateDescriptor<>("cooldownState", Types.LONG, Types.LONG));
        mapper = new ObjectMapper();
    }

    @Override
    public void processElement(LogEvent event, ReadOnlyContext ctx, Collector<String> out) throws Exception {
        long currentMs = ctx.currentProcessingTime();
        
        WindowAccumulator acc = windowState.value();
        if (acc == null) {
            acc = new WindowAccumulator(currentMs, currentMs + 10_000); // 10 seconds default
            // Register a timer to fire when the window ends
            ctx.timerService().registerProcessingTimeTimer(acc.windowEndMs);
        }
        
        acc.add(event.severity);
        windowState.update(acc);
    }

    @Override
    public void onTimer(long timestamp, OnTimerContext ctx, Collector<String> out) throws Exception {
        WindowAccumulator acc = windowState.value();
        if (acc != null && timestamp == acc.windowEndMs) {
            WindowAccumulator prevAcc = previousWindowState.value();
            // Reconstruct tenantId and service from the key
            String key = ctx.getCurrentKey();
            String[] parts = key.split("_", 2);
            String currentTenant = parts[0];
            String currentService = parts.length > 1 ? parts[1] : "";

            // Evaluate rules at end of window
            for (Map.Entry<Long, String> entry : ctx.getBroadcastState(RULE_STATE_DESCRIPTOR).immutableEntries()) {
                JsonNode rule = mapper.readTree(entry.getValue());
                String ruleTenant = rule.get("tenantId").asText();
                String ruleService = rule.get("service") != null ? rule.get("service").asText() : "";
                
                if (ruleTenant.equals(currentTenant) && ruleService.equals(currentService)) {
                    evaluateRule(rule, acc, prevAcc, timestamp, out);
                }
            }
            
            // Save current to previous and clear the window state
            previousWindowState.update(acc);
            windowState.clear();
        }
    }

    private void evaluateRule(JsonNode rule, WindowAccumulator acc, WindowAccumulator prevAcc, long currentMs, Collector<String> out) throws Exception {
        String ruleType = rule.get("ruleType").asText();
        String metric = rule.get("metric").asText();
        double value = 0;
        if ("error_count".equals(metric)) {
            value = acc.errorCount;
        } else if ("error_rate".equals(metric)) {
            value = acc.getErrorRate();
        }

        double evaluationValue = value;

        if ("SPIKE".equals(ruleType)) {
            if (prevAcc == null) {
                return; // Not enough history to evaluate a spike
            }
            double prevValue = 0;
            if ("error_count".equals(metric)) {
                prevValue = prevAcc.errorCount;
            } else if ("error_rate".equals(metric)) {
                prevValue = prevAcc.getErrorRate();
            }

            if (prevValue == 0) {
                // If previous was 0, any current value > 0 is treated as a massive spike
                evaluationValue = value > 0 ? Double.MAX_VALUE : 0;
            } else {
                evaluationValue = value / prevValue;
            }
        } else if (!"STATIC".equals(ruleType)) {
            return;
        }

        JsonNode thresholds = mapper.readTree(rule.get("thresholds").asText());
        String severity = null;
        
        if (thresholds.has("HIGH") && evaluationValue >= thresholds.get("HIGH").asDouble()) {
            severity = "HIGH";
        } else if (thresholds.has("MED") && evaluationValue >= thresholds.get("MED").asDouble()) {
            severity = "MED";
        } else if (thresholds.has("LOW") && evaluationValue >= thresholds.get("LOW").asDouble()) {
            severity = "LOW";
        }

        if (severity != null) {
            long ruleId = rule.get("id").asLong();
            Long lastAlert = cooldownState.get(ruleId);
            long cooldownMs = rule.get("cooldownMinutes").asLong() * 60_000;
            
            if (lastAlert == null || (currentMs - lastAlert) > cooldownMs) {
                // Trigger alert
                String alertJson = String.format(
                    "{\"rule_id\": %d, \"tenant_id\": %d, \"service\": \"%s\", \"severity\": \"%s\", \"status\": \"OPEN\", \"created_at\": %d, \"summary\": \"%s breached threshold\"}",
                    ruleId, rule.get("tenantId").asLong(), rule.get("service").asText(), severity, currentMs, metric
                );
                out.collect(alertJson);
                cooldownState.put(ruleId, currentMs);
            }
        }
    }

    @Override
    public void processBroadcastElement(String ruleJson, Context ctx, Collector<String> out) throws Exception {
        if (ruleJson == null || ruleJson.isEmpty()) {
            // Can't easily delete without rule ID in this signature, assuming ruleJson has the payload
            // Oh wait, the Kafka topic key has the rule ID, but we only consume value in basic broadcast.
            // Actually, KafkaRecordDeserializationSchema allows getting key and value.
            return;
        }
        JsonNode rule = mapper.readTree(ruleJson);
        long ruleId = rule.get("id").asLong();
        if (rule.get("active").asBoolean()) {
            ctx.getBroadcastState(RULE_STATE_DESCRIPTOR).put(ruleId, ruleJson);
        } else {
            ctx.getBroadcastState(RULE_STATE_DESCRIPTOR).remove(ruleId);
        }
    }
}
