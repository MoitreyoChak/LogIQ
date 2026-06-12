import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Server, CheckCircle2, AlertCircle, HelpCircle, Activity } from "lucide-react";
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';

export function DashboardPage() {
  const { data: services, isLoading } = useQuery({
    queryKey: ['services', 'health'],
    queryFn: async () => {
      const res = await fetch('/api/v1/services');
      if (!res.ok) throw new Error('Failed to fetch services');
      return res.json();
    },
    refetchInterval: 10000, // Auto-refresh every 10s
  });

  const getHealth = (lastSignal: number | null) => {
    if (!lastSignal) return { status: 'NO DATA', color: 'text-text-tertiary', bg: 'bg-surface-4 border-surface-border', icon: HelpCircle };
    const age = Date.now() - lastSignal;
    if (age < 300000) {
      return { status: 'OK', color: 'text-status-active', bg: 'bg-[rgba(0,199,190,0.15)] border-[rgba(0,199,190,0.4)]', icon: CheckCircle2 };
    }
    return { status: 'DEGRADED', color: 'text-severity-med', bg: 'bg-[rgba(255,159,10,0.15)] border-[rgba(255,159,10,0.4)]', icon: AlertCircle };
  };

  const activeCount = services?.filter((s: any) => getHealth(s.lastSignalReceivedAt).status === 'OK').length || 0;
  const degradedCount = services?.filter((s: any) => getHealth(s.lastSignalReceivedAt).status === 'DEGRADED').length || 0;
  const noDataCount = services?.filter((s: any) => getHealth(s.lastSignalReceivedAt).status === 'NO DATA').length || 0;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Service Health</h1>
          <p className="text-[14px] text-text-secondary">Operational overview of your registered services.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/services">
            <Button className="bg-purple-600 hover:bg-purple-700 text-white border-none h-[40px]">
              Manage Services
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-surface-2 border-surface-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-serif font-normal text-[18px] tracking-[-0.3px] text-text-primary">Healthy</CardTitle>
            <CheckCircle2 className="h-5 w-5 text-status-active" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-status-active">{activeCount}</div>
            <p className="text-xs text-muted-foreground mt-1 text-text-secondary">
              Services operating normally
            </p>
          </CardContent>
        </Card>
        
        <Card className="bg-surface-2 border-surface-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-serif font-normal text-[18px] tracking-[-0.3px] text-text-primary">Degraded</CardTitle>
            <AlertCircle className="h-5 w-5 text-severity-med" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-severity-med">{degradedCount}</div>
            <p className="text-xs text-muted-foreground mt-1 text-text-secondary">
              Services with delayed signals
            </p>
          </CardContent>
        </Card>

        <Card className="bg-surface-2 border-surface-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-serif font-normal text-[18px] tracking-[-0.3px] text-text-primary">No Data</CardTitle>
            <HelpCircle className="h-5 w-5 text-text-tertiary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-text-tertiary">{noDataCount}</div>
            <p className="text-xs text-muted-foreground mt-1 text-text-secondary">
              Services awaiting first signal
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-[18px] font-sans font-semibold text-text-primary px-2">Service Tiles</h2>
        
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-[120px] bg-surface-2 border border-surface-border rounded-[12px] animate-pulse"></div>)}
          </div>
        ) : services && services.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {services.map((s: any) => {
              const health = getHealth(s.lastSignalReceivedAt);
              const Icon = health.icon;
              return (
                <div key={s.id} className="rounded-[12px] border border-surface-border bg-surface-2 p-5 shadow-sm hover:border-purple-400/50 hover:bg-surface-3 transition-colors flex flex-col justify-between min-h-[140px]">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-[36px] w-[36px] rounded-full items-center justify-center bg-surface-4">
                        <Server className="h-4 w-4 text-purple-300" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[15px] font-sans font-semibold text-text-primary truncate max-w-[120px]" title={s.name}>{s.name}</span>
                        <span className="text-[11px] text-text-secondary font-mono mt-0.5">ID: {s.id}</span>
                      </div>
                    </div>
                    
                    <span className={cn(
                      "flex items-center gap-1.5 px-[8px] py-[3px] rounded-[4px] text-[10px] font-semibold tracking-[0.8px] uppercase border",
                      health.color, health.bg
                    )}>
                      <Icon className="h-3 w-3" />
                      {health.status}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-[12px] text-text-secondary">
                    <div className="flex items-center gap-1.5">
                      <Activity className="h-3.5 w-3.5 opacity-70" />
                      <span>Last Signal:</span>
                    </div>
                    <span className="font-medium text-text-primary">
                      {s.lastSignalReceivedAt ? new Date(s.lastSignalReceivedAt).toLocaleTimeString() : 'Never'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-16 border border-dashed border-surface-border rounded-[12px] text-text-tertiary bg-surface-1">
            <Server className="h-12 w-12 mb-4 opacity-20" />
            <p className="text-[15px] font-medium text-text-secondary">No services registered yet.</p>
            <Link to="/services" className="text-purple-400 hover:text-purple-300 text-[14px] mt-2 font-medium">
              Go to Services Page
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
