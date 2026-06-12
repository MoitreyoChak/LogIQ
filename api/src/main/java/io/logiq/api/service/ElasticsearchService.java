package io.logiq.api.service;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch.core.SearchRequest;
import co.elastic.clients.elasticsearch.core.SearchResponse;
import co.elastic.clients.elasticsearch.core.search.Hit;
import co.elastic.clients.elasticsearch.core.search.Highlight;
import co.elastic.clients.elasticsearch.core.search.HighlightField;
import co.elastic.clients.elasticsearch._types.query_dsl.BoolQuery;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import co.elastic.clients.elasticsearch._types.query_dsl.RangeQuery;
import co.elastic.clients.elasticsearch._types.SortOrder;
import co.elastic.clients.json.JsonData;
import io.logiq.api.dto.LogSearchRequest;
import io.logiq.api.dto.LogSearchResponse;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import io.logiq.api.repo.ServiceRepository;
import io.logiq.api.repo.Service;
import java.util.stream.Collectors;
import co.elastic.clients.elasticsearch._types.FieldValue;

@org.springframework.stereotype.Service
public class ElasticsearchService {

    private final ElasticsearchClient esClient;
    private final ServiceRepository serviceRepository;

    public ElasticsearchService(ElasticsearchClient esClient, ServiceRepository serviceRepository) {
        this.esClient = esClient;
        this.serviceRepository = serviceRepository;
    }

    public List<LogSearchResponse> searchLogs(long tenantId, LogSearchRequest request) throws IOException {
        List<String> registeredServiceNames = serviceRepository.findAll().stream()
                .filter(s -> s.getTenantId().equals(tenantId))
                .map(Service::getName)
                .collect(Collectors.toList());

        if (registeredServiceNames.isEmpty()) {
            return new ArrayList<>();
        }

        BoolQuery.Builder boolQuery = new BoolQuery.Builder();

        // Must match tenantId
        boolQuery.filter(f -> f.term(t -> t.field("tenantId").value(String.valueOf(tenantId))));

        // Must match a registered service
        boolQuery.filter(f -> f.terms(t -> t.field("service").terms(t2 -> {
            List<FieldValue> values = registeredServiceNames.stream()
                .map(FieldValue::of)
                .collect(Collectors.toList());
            return t2.value(values);
        })));

        if (request.getService() != null && !request.getService().isEmpty()) {
            boolQuery.filter(f -> f.term(t -> t.field("service").value(request.getService())));
        }

        if (request.getSeverity() != null && !request.getSeverity().isEmpty()) {
            boolQuery.filter(f -> f.term(t -> t.field("severity").value(request.getSeverity())));
        }

        if (request.getStartTimeMs() != null || request.getEndTimeMs() != null) {
            RangeQuery.Builder range = new RangeQuery.Builder().field("timestampMs");
            if (request.getStartTimeMs() != null) {
                range.gte(JsonData.of(request.getStartTimeMs()));
            }
            if (request.getEndTimeMs() != null) {
                range.lte(JsonData.of(request.getEndTimeMs()));
            }
            boolQuery.filter(f -> f.range(range.build()));
        }

        if (request.getKeyword() != null && !request.getKeyword().isEmpty()) {
            boolQuery.must(m -> m.match(t -> t.field("message").query(request.getKeyword())));
        }

        Highlight highlight = null;
        if (request.getKeyword() != null && !request.getKeyword().isEmpty()) {
            highlight = new Highlight.Builder()
                .preTags("<mark>")
                .postTags("</mark>")
                .fields("message", new HighlightField.Builder().build())
                .build();
        }

        Highlight finalHighlight = highlight;
        SearchRequest searchRequest = new SearchRequest.Builder()
                .index("logs-logiq")
                .query(q -> q.bool(boolQuery.build()))
                .sort(s -> s.field(f -> f.field("timestampMs").order(SortOrder.Desc)))
                .size(request.getSize() > 0 ? request.getSize() : 100)
                .highlight(finalHighlight)
                .build();

        try {
            SearchResponse<Map> response = esClient.search(searchRequest, Map.class);

            List<LogSearchResponse> results = new ArrayList<>();
            for (Hit<Map> hit : response.hits().hits()) {
                Map<String, Object> source = hit.source();
                if (source == null) continue;

                LogSearchResponse res = new LogSearchResponse();
                res.setTimestampMs(Long.parseLong(source.get("timestampMs").toString()));
                res.setService(source.get("service") != null ? source.get("service").toString() : null);
                res.setSeverity(source.get("severity") != null ? source.get("severity").toString() : null);
                
                // Apply highlighting if present
                if (hit.highlight() != null && hit.highlight().containsKey("message") && !hit.highlight().get("message").isEmpty()) {
                    res.setMessage(hit.highlight().get("message").get(0));
                } else {
                    res.setMessage(source.get("message") != null ? source.get("message").toString() : null);
                }
                
                res.setTraceId(source.get("trace_id") != null ? source.get("trace_id").toString() : null);
                res.setSpanId(source.get("span_id") != null ? source.get("span_id").toString() : null);
                
                if (source.get("attributes") instanceof Map) {
                    res.setAttributes((Map<String, Object>) source.get("attributes"));
                }

                results.add(res);
            }

            return results;
        } catch (co.elastic.clients.elasticsearch._types.ElasticsearchException e) {
            if (e.response() != null && e.response().error() != null && "index_not_found_exception".equals(e.response().error().type())) {
                return new ArrayList<>();
            }
            throw e;
        }
    }
    public List<LogSearchResponse> getRecentErrors(long tenantId, String service, long timestampMs) throws IOException {
        LogSearchRequest req = new LogSearchRequest();
        req.setService(service);
        req.setSeverity("ERROR");
        req.setStartTimeMs(timestampMs - 60000);
        req.setEndTimeMs(timestampMs + 60000);
        req.setSize(50);
        return searchLogs(tenantId, req);
    }
}
