# API Contracts: LogIQ Observability Platform MVP

All endpoints authenticate via session cookie. 
All error responses use the standard envelope:
```json
{
  "error": {
    "code": "string",
    "message": "string",
    "trace_id": "string"
  }
}
```

## 1. Services
* `GET /api/v1/services`
  - Returns: List of services owned by current user.
* `POST /api/v1/services`
  - Body: `{ "name": "string", "description": "string" }`
  - Returns: `{ "id": "number", "name": "string", "apiKey": "string" }` *(apiKey shown only here)*

## 2. Alert Rules
* `GET /api/v1/rules`
  - Returns: List of rules.
* `POST /api/v1/rules`
  - Body: Rule definition (metric, type, thresholds, window, cooldown).
  - Returns: Created rule.
* `PUT /api/v1/rules/{id}`
  - Body: Rule definition to update.
  - Returns: Updated rule.
* `DELETE /api/v1/rules/{id}`
  - Returns: `204 No Content`.

## 3. Alerts
* `GET /api/v1/alerts?service=&severity=&status=&page=`
  - Returns: Paginated alert list.
* `GET /api/v1/alerts/{id}`
  - Returns: Composite detail object (metadata + metrics chart data + recent error logs).
* `PUT /api/v1/alerts/{id}/status`
  - Body: `{ "status": "ACKNOWLEDGED|ESCALATED|OPEN" }`
  - Returns: Updated alert.

## 4. Logs
* `POST /api/v1/logs/search`
  - Body: Search intent JSON (service, severity, time range, keywords).
  - Returns: Array of log records with highlighting applied.
* `GET /api/v1/logs/trace/{traceId}`
  - Returns: All logs for the trace, ordered chronologically.

## 5. Analytics
* `POST /api/v1/analytics/query`
  - Body: Query intent JSON (function, field, group_by, filters, time_range).
  - Returns: Chart data payload.
* `POST /api/v1/analytics/metrics`
  - Body: `{ "name": "string", "query": { ...query intent... } }`
  - Returns: Saved metric definition.
* `GET /api/v1/analytics/metrics`
  - Returns: List of user's saved metrics.
