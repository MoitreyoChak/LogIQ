import time
import random
import argparse
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.resources import Resource
from opentelemetry._logs import set_logger_provider
from opentelemetry.sdk._logs import LoggerProvider, LoggingHandler
from opentelemetry.sdk._logs.export import BatchLogRecordProcessor
from opentelemetry.exporter.otlp.proto.grpc._log_exporter import OTLPLogExporter
import logging

def main():
    parser = argparse.ArgumentParser(description="OTLP Test Producer")
    parser.add_argument("--api-key", required=False, help="API key for OTLP Authorization header")
    parser.add_argument("--service-name", "--service", dest="service_name", default="checkout", help="Service name (default: checkout)")
    parser.add_argument("--errors", type=int, default=0, help="Number of ERROR logs to blast (default: 0 = run infinitely with random logs)")
    args = parser.parse_args()

    resource = Resource.create({"service.name": args.service_name, "deployment.environment": "local"})
    headers = {"authorization": f"Bearer {args.api_key}"}

    # Traces
    trace.set_tracer_provider(TracerProvider(resource=resource))
    tracer = trace.get_tracer(__name__)
    span_processor = BatchSpanProcessor(OTLPSpanExporter(endpoint="localhost:4317", insecure=True, headers=headers))
    trace.get_tracer_provider().add_span_processor(span_processor)

    # Logs
    logger_provider = LoggerProvider(resource=resource)
    set_logger_provider(logger_provider)
    exporter = OTLPLogExporter(endpoint="localhost:4317", insecure=True, headers=headers)
    logger_provider.add_log_record_processor(BatchLogRecordProcessor(exporter))
    handler = LoggingHandler(level=logging.NOTSET, logger_provider=logger_provider)
    logging.getLogger().addHandler(handler)
    logger = logging.getLogger(__name__)

    print(f"Sending synthetic OTLP logs and traces to localhost:4317 for service '{args.service_name}'...")
    try:
        if args.errors > 0:
            print(f"Blasting {args.errors} ERROR logs...")
            for i in range(args.errors):
                with tracer.start_as_current_span("test-operation") as span:
                    span.set_attribute("http.response.status_code", 500)
                    span.set_attribute("http.route", "/test")
                    logger.error("Something went wrong!", extra={"metadata": {"test": "value"}})
                    if (i+1) % 10 == 0:
                        print(f"[{time.strftime('%X')}] Sent {i+1} / {args.errors} errors...")
                time.sleep(0.01)
            print("Done blasting errors.")
            # Important: Give OpenTelemetry exporter time to flush before exiting
            time.sleep(1)
        else:
            while True:
                with tracer.start_as_current_span("test-operation") as span:
                    status_code = random.choice([200, 200, 200, 500])
                    span.set_attribute("http.response.status_code", status_code)
                    span.set_attribute("http.route", "/test")
                    
                    if status_code == 500:
                        logger.error("Something went wrong!", extra={"metadata": {"test": "value"}})
                        print(f"[{time.strftime('%X')}] Sent 500 Error trace & log")
                    else:
                        logger.info("Processed request successfully.")
                        print(f"[{time.strftime('%X')}] Sent 200 OK trace & log")
                        
                time.sleep(1)
    except KeyboardInterrupt:
        print("Stopping producer.")

if __name__ == "__main__":
    main()
