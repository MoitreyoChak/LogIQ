package io.logiq.flink.telemetry;

import org.apache.flink.streaming.api.functions.windowing.ProcessWindowFunction;
import org.apache.flink.streaming.api.windowing.windows.TimeWindow;
import org.apache.flink.util.Collector;

public class TelemetryWindowFunction extends ProcessWindowFunction<TelemetryEvent, TelemetryEvent, String, TimeWindow> {

    @Override
    public void process(String key, Context context, Iterable<TelemetryEvent> elements, Collector<TelemetryEvent> out) {
        TelemetryEvent result = elements.iterator().next();
        result.timestampMs = context.window().getStart();
        out.collect(result);
    }
}
