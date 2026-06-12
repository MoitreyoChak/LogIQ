import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip } from 'recharts';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card';
import { AlertTriangle, Clock, Server, Activity, CheckCircle2, Sparkles, ArrowLeft, Terminal } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

export function AlertDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['alert', id],
    queryFn: async () => {
      const res = await fetch(`/api/v1/alerts/${id}`);
      if (!res.ok) throw new Error('Failed to fetch alert');
      return res.json();
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const res = await fetch(`/api/v1/alerts/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (!res.ok) throw new Error('Failed to update status');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert', id] });
    }
  });

  if (isLoading) return <div className="p-12 animate-pulse text-2xl text-primary font-bold text-center">Loading alert details...</div>;
  if (!data?.alert) return <div className="p-8 text-muted-foreground">Alert not found.</div>;

  const alert = data.alert;
  const metrics = data.metricSeries || [];
  const logs = data.recentErrors || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/alerts')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{alert.summary}</h1>
            <Badge variant={alert.severity === 'HIGH' ? 'destructive' : 'default'}>{alert.severity}</Badge>
            <Badge variant="outline">{alert.status}</Badge>
          </div>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <Server className="h-4 w-4" /> {alert.service}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2 text-primary">
                <Sparkles className="h-5 w-5" /> AI Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed">
                This alert indicates a sustained spike in CPU usage for the <span className="font-mono text-primary bg-primary/10 px-1 rounded">payment-api</span> service.
                Historical context suggests this is highly correlated with the recent deployment of version 1.4.2 which introduced a new caching layer.
                <br/><br/>
                <strong>Recommendation:</strong> Consider scaling horizontally immediately to mitigate latency, and inspect the `processPayment` method traces for lock contention.
              </p>
            </CardContent>
          </Card>

          <Tabs defaultValue="context" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="context">Context & Metrics</TabsTrigger>
              <TabsTrigger value="logs">Related Logs</TabsTrigger>
            </TabsList>
            <TabsContent value="context" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Event Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <span className="text-muted-foreground flex items-center gap-2"><Server className="h-4 w-4"/> Service</span>
                      <span className="font-medium">{alert.service}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground flex items-center gap-2"><Activity className="h-4 w-4"/> Rule</span>
                      <span className="font-medium">{alert.rule?.name || 'N/A'}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground flex items-center gap-2"><Clock className="h-4 w-4"/> Triggered At</span>
                      <span className="font-medium">{new Date(alert.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <div className="h-64 rounded-xl border bg-card p-4">
                {metrics.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metrics} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorMetrics" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis 
                        dataKey="timestampMs" 
                        tickFormatter={(unixTime: number) => new Date(unixTime).toLocaleTimeString()}
                        stroke="#888888"
                        fontSize={12}
                      />
                      <YAxis stroke="#888888" fontSize={12} />
                      <RechartsTooltip 
                        labelFormatter={(label) => new Date(label).toLocaleString()}
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                      />
                      <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorMetrics)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">No metrics available</div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="logs" className="pt-4 space-y-4">
              <div className="flex justify-end">
                <Button variant="outline" size="sm" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground rounded-full" asChild>
                  <Link to={`/logs?service=${alert.service}&startTime=${alert.createdAt - 5*60000}&endTime=${alert.createdAt + 5*60000}`}>
                    Investigate in Logs Explorer
                  </Link>
                </Button>
              </div>
              <Card className="bg-black text-slate-300 font-mono text-sm">
                <CardContent className="p-4 space-y-2 max-h-96 overflow-y-auto">
                  {logs.length > 0 ? logs.map((log: any, i: number) => (
                    <div key={i} className="flex gap-4">
                      <span className="text-slate-500 whitespace-nowrap">{new Date(log.timestampMs).toLocaleTimeString()}</span>
                      <span className="text-red-400">{log.severity}</span>
                      <span className="text-blue-300">{log.service}</span>
                      <span>{log.message}</span>
                    </div>
                  )) : (
                    <div className="text-muted-foreground">No recent error logs found.</div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-4 relative">
                  <div className="absolute left-2 top-6 bottom-[-20px] w-px bg-border"></div>
                  <div className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground z-10">
                    <AlertTriangle className="h-3 w-3" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">Alert Triggered</span>
                    <span className="text-xs text-muted-foreground">{new Date(alert.createdAt).toLocaleString()}</span>
                  </div>
                </div>
                {alert.status !== 'OPEN' && (
                  <div className="flex gap-4 relative">
                    <div className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground z-10">
                      <CheckCircle2 className="h-3 w-3" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">Acknowledged</span>
                      <span className="text-xs text-muted-foreground">System Admin</span>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {alert.status === 'OPEN' && (
                <Button 
                  className="w-full gap-2" 
                  onClick={() => updateStatusMutation.mutate('ACKNOWLEDGED')}
                  disabled={updateStatusMutation.isPending}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Acknowledge
                </Button>
              )}
              {alert.status !== 'RESOLVED' && (
                <Button 
                  variant="outline" 
                  className="w-full gap-2"
                  onClick={() => updateStatusMutation.mutate('RESOLVED')}
                  disabled={updateStatusMutation.isPending}
                >
                  Mark as Resolved
                </Button>
              )}
              <Button variant="secondary" className="w-full gap-2">
                <Terminal className="h-4 w-4" /> Run Runbook
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
