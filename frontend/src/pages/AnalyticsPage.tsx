import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Play, Save, Trash2, BarChart2 } from "lucide-react";
import { toast } from 'sonner';

export function AnalyticsPage() {
  const queryClient = useQueryClient();
  
  const [metric, setMetric] = useState('SUM');
  const [field, setField] = useState('error_count');
  const [groupBy, setGroupBy] = useState<string[]>(['service']);
  const [interval, setInterval] = useState('5 MINUTE');
  const [timeRangeHours, setTimeRangeHours] = useState(24);
  const [metricName, setMetricName] = useState('');

  // Fetch saved metrics
  const { data: savedMetrics } = useQuery({
    queryKey: ['saved_metrics'],
    queryFn: async () => {
      const res = await fetch('/api/v1/analytics/metrics');
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    }
  });

  // Query Execution
  const executeQueryMutation = useMutation({
    mutationFn: async () => {
      const endMs = Date.now();
      const startMs = endMs - (timeRangeHours * 3600 * 1000);
      const res = await fetch('/api/v1/analytics/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metric, field, groupBy, interval, startMs, endMs, filters: {}
        })
      });
      if (!res.ok) throw new Error('Query failed');
      return res.json();
    }
  });

  // Save Metric
  const saveMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch('/api/v1/analytics/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, metric, field, groupBy, 
          timeRange: { hours: timeRangeHours.toString() }, 
          filters: {}
        })
      });
      if (!res.ok) throw new Error('Failed to save');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved_metrics'] });
      toast.success('Metric saved successfully');
      setMetricName('');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/v1/analytics/metrics/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved_metrics'] });
      toast.success('Metric deleted');
    }
  });

  const handleRunQuery = () => {
    executeQueryMutation.mutate();
  };

  const handleSave = () => {
    if (!metricName) {
      toast.error('Please enter a name for the metric');
      return;
    }
    saveMutation.mutate(metricName);
  };

  const loadSavedMetric = (m: any) => {
    setMetric(m.metric);
    setField(m.field);
    setGroupBy(m.groupBy || []);
    if (m.timeRange?.hours) setTimeRangeHours(parseInt(m.timeRange.hours));
    setTimeout(() => handleRunQuery(), 100);
  };

  // Helper to format chart data
  const formatData = (data: any[]) => {
    if (!data || data.length === 0) return [];
    
    if (!groupBy || groupBy.length === 0) return data.map(d => ({...d, formattedTime: new Date(d.ts_ms).toLocaleTimeString()}));
    
    const pivotKey = groupBy[0]; 
    const groupedData: Record<string, any> = {};
    
    data.forEach(row => {
      const ts = row.ts_ms;
      if (!ts) return;
      if (!groupedData[ts]) {
        groupedData[ts] = { ts_ms: ts, formattedTime: new Date(ts).toLocaleTimeString() };
      }
      const pKey = row[pivotKey] || 'value';
      groupedData[ts][pKey] = row.val;
    });
    
    return Object.values(groupedData).sort((a: any, b: any) => a.ts_ms - b.ts_ms);
  };

  const chartData = formatData(executeQueryMutation.data || []);
  
  const seriesKeys = Array.from(
    new Set(
      chartData.flatMap(d => Object.keys(d).filter(k => k !== 'ts_ms' && k !== 'formattedTime'))
    )
  );

  // Fill missing keys with 0 so the chart draws a continuous line down to 0
  chartData.forEach(d => {
    seriesKeys.forEach(key => {
      if (d[key] === undefined) {
        d[key] = 0;
      }
    });
  });

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Analytics</h1>
          <p className="text-[14px] text-text-secondary">Build queries and visualize your telemetry data.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-4 lg:col-span-3 space-y-6">
          <Card className="bg-surface-2 border-surface-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-[16px] font-sans font-semibold text-text-primary">Query Builder</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-[13px] text-text-secondary font-medium">Metric</label>
                <select 
                  className="w-full h-[36px] bg-surface-1 border-surface-border rounded-md text-sm text-text-primary px-3 outline-none focus:border-purple-500"
                  value={metric} onChange={e => setMetric(e.target.value)}
                >
                  <option value="COUNT">COUNT</option>
                  <option value="SUM">SUM</option>
                  <option value="AVG">AVG</option>
                  <option value="MAX">MAX</option>
                  <option value="P95">P95</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="text-[13px] text-text-secondary font-medium">Field</label>
                <select 
                  className="w-full h-[36px] bg-surface-1 border-surface-border rounded-md text-sm text-text-primary px-3 outline-none focus:border-purple-500"
                  value={field} onChange={e => setField(e.target.value)}
                >
                  <option value="*">*</option>
                  <option value="error_count">error_count</option>
                  <option value="latency_ms">latency_ms</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="text-[13px] text-text-secondary font-medium">Group By</label>
                <select 
                  className="w-full h-[36px] bg-surface-1 border-surface-border rounded-md text-sm text-text-primary px-3 outline-none focus:border-purple-500"
                  value={groupBy[0] || ''} onChange={e => setGroupBy(e.target.value ? [e.target.value] : [])}
                >
                  <option value="">None</option>
                  <option value="service">service</option>
                  <option value="severity">severity</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[13px] text-text-secondary font-medium">Interval</label>
                <select 
                  className="w-full h-[36px] bg-surface-1 border-surface-border rounded-md text-sm text-text-primary px-3 outline-none focus:border-purple-500"
                  value={interval} onChange={e => setInterval(e.target.value)}
                >
                  <option value="1 MINUTE">1 Minute</option>
                  <option value="5 MINUTE">5 Minutes</option>
                  <option value="1 HOUR">1 Hour</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[13px] text-text-secondary font-medium">Time Range (Hours)</label>
                <Input 
                  type="number" 
                  value={timeRangeHours} 
                  onChange={e => setTimeRangeHours(parseInt(e.target.value) || 1)}
                  className="h-[36px] bg-surface-1 border-surface-border"
                />
              </div>

              <Button onClick={handleRunQuery} className="w-full bg-purple-600 hover:bg-purple-700 text-white border-none mt-2" disabled={executeQueryMutation.isPending}>
                <Play className="h-4 w-4 mr-2" />
                {executeQueryMutation.isPending ? 'Running...' : 'Run Query'}
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-surface-2 border-surface-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-[16px] font-sans font-semibold text-text-primary">Saved Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input 
                  placeholder="Metric name" 
                  value={metricName} 
                  onChange={e => setMetricName(e.target.value)}
                  className="h-[32px] bg-surface-1 border-surface-border text-sm"
                />
                <Button onClick={handleSave} variant="secondary" className="h-[32px] px-3" disabled={saveMutation.isPending}>
                  <Save className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-2 mt-4 max-h-[200px] overflow-y-auto">
                {savedMetrics?.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between p-2 rounded-md bg-surface-1 border border-surface-border hover:bg-surface-3 group">
                    <button onClick={() => loadSavedMetric(m)} className="text-[13px] text-text-primary text-left flex-1 truncate">
                      {m.name}
                    </button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => deleteMutation.mutate(m.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-8 lg:col-span-9">
          <Card className="h-full min-h-[500px] bg-surface-2 border-surface-border shadow-sm flex flex-col">
            <CardHeader>
              <CardTitle className="font-serif font-normal text-[20px] tracking-[-0.3px] text-text-primary flex items-center gap-2">
                <BarChart2 className="h-5 w-5 text-purple-400" />
                Results
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-start overflow-y-auto">
              {executeQueryMutation.isPending ? (
                <div className="text-center text-text-secondary animate-pulse mt-10">Running query...</div>
              ) : chartData.length > 0 ? (
                <div className="space-y-8 mt-4">
                  {seriesKeys.map((key, i) => (
                    <div key={key} className="h-[300px] w-full">
                      {groupBy && groupBy.length > 0 && key !== 'val' && (
                        <h3 className="text-sm font-medium mb-2 text-text-secondary text-center">{key}</h3>
                      )}
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id={`colorArea-${i}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={`hsl(${260 + i * 40}, 70%, 60%)`} stopOpacity={0.3}/>
                              <stop offset="95%" stopColor={`hsl(${260 + i * 40}, 70%, 60%)`} stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.3} />
                          <XAxis dataKey="formattedTime" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip
                            contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }}
                            itemStyle={{ color: 'hsl(var(--foreground))' }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey={key} 
                            name={key}
                            stroke={`hsl(${260 + i * 40}, 70%, 60%)`} 
                            strokeWidth={2} 
                            fillOpacity={1} 
                            fill={`url(#colorArea-${i})`} 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-text-secondary mt-10">
                  No data available. Run a query to see results.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
