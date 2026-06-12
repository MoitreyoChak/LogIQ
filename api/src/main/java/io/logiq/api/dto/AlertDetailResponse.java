package io.logiq.api.dto;

import io.logiq.api.repo.Alert;
import java.util.List;

public class AlertDetailResponse {
    private Alert alert;
    private List<MetricPoint> metricSeries;
    private List<LogSearchResponse> recentErrors;

    public AlertDetailResponse(Alert alert, List<MetricPoint> metricSeries, List<LogSearchResponse> recentErrors) {
        this.alert = alert;
        this.metricSeries = metricSeries;
        this.recentErrors = recentErrors;
    }

    public Alert getAlert() { return alert; }
    public void setAlert(Alert alert) { this.alert = alert; }
    public List<MetricPoint> getMetricSeries() { return metricSeries; }
    public void setMetricSeries(List<MetricPoint> metricSeries) { this.metricSeries = metricSeries; }
    public List<LogSearchResponse> getRecentErrors() { return recentErrors; }
    public void setRecentErrors(List<LogSearchResponse> recentErrors) { this.recentErrors = recentErrors; }
}
