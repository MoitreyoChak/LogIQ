import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Activity, Filter, Search, Eye, Check } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';

export function AlertsListPage() {
  const { data: alerts, isLoading } = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => {
      const res = await fetch('/api/v1/alerts');
      if (!res.ok) throw new Error('Failed to fetch alerts');
      return res.json();
    },
    refetchInterval: 10000,
  });

  const renderSummary = (summary: string) => {
    if (!summary) return null;
    const parts = summary.split(' ');
    if (parts.length > 1) {
      const metricName = parts[0];
      const rest = parts.slice(1).join(' ');
      return (
        <>
          <span className="font-bold text-purple-200">{metricName}</span>{' '}
          <span className="text-text-primary">{rest}</span>
        </>
      );
    }
    return <span className="text-text-primary">{summary}</span>;
  };

  const getRelativeTime = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;
    return `${Math.floor(hours / 24)} d ago`;
  };

  return (
    <div className="space-y-6 flex flex-col h-full pb-10">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Active Alerts</h1>
          <p className="text-text-secondary text-[14px] font-sans">Manage and resolve anomalies detected across your services.</p>
        </div>
        <div className="flex gap-3 items-center">
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-tertiary" />
            <Input 
              placeholder="Search alerts..." 
              className="pl-9 h-[40px] bg-surface-1 border-surface-border rounded-lg text-[14px] placeholder:text-text-tertiary focus-visible:ring-0 focus-visible:border-purple-400 focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)]" 
            />
          </div>
          <Button variant="outline" size="sm" className="h-[40px] gap-2 font-medium border-surface-border text-text-primary hover:bg-surface-3 bg-surface-1 rounded-[8px]">
            <Filter className="h-4 w-4" /> Filter
          </Button>
        </div>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col border-surface-border border-t bg-surface-2 rounded-[16px] shadow-sm">
        {isLoading ? (
          <div className="p-12 animate-pulse text-lg text-purple-400 font-medium text-center">Loading alerts...</div>
        ) : (
          <div className="overflow-auto flex-1">
            <Table>
              <TableHeader className="bg-surface-3 sticky top-0 z-10 border-b border-surface-border">
                <TableRow className="border-b-0 hover:bg-transparent h-[48px]">
                  <TableHead className="w-[150px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Service</TableHead>
                  <TableHead className="w-[100px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Severity</TableHead>
                  <TableHead className="font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Summary</TableHead>
                  <TableHead className="w-[120px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Status</TableHead>
                  <TableHead className="w-[180px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Time</TableHead>
                  <TableHead className="text-right w-[180px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts?.map((alert: any, index: number) => (
                  <TableRow 
                    key={alert.id} 
                    className="border-b border-surface-border hover:bg-surface-3 transition-colors group stagger-fade-in h-[60px]"
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    <TableCell className={cn(
                      "font-sans font-semibold text-[15px] text-text-primary relative",
                      alert.severity === 'HIGH' && "border-l-[3px] border-l-severity-high",
                      alert.severity !== 'HIGH' && "border-l-[3px] border-l-transparent"
                    )}>
                      {alert.service}
                    </TableCell>
                    <TableCell>
                      <span className={cn(
                        "inline-flex items-center px-[8px] py-[3px] rounded-[4px] text-[10px] font-sans font-extrabold tracking-[1px] uppercase border",
                        alert.severity === 'HIGH' 
                          ? "bg-[rgba(255,77,109,0.15)] border-[rgba(255,77,109,0.5)] text-severity-high animate-pulse-glow" 
                          : alert.severity === 'MED' 
                            ? "bg-[rgba(255,159,10,0.15)] border-[rgba(255,159,10,0.5)] text-severity-med"
                            : "bg-[rgba(48,209,88,0.12)] border-[rgba(48,209,88,0.4)] text-severity-low"
                      )}>
                        {alert.severity}
                      </span>
                    </TableCell>
                    <TableCell className="text-[14px] font-sans truncate max-w-[300px]">
                      {renderSummary(alert.summary)}
                    </TableCell>
                    <TableCell>
                      <span className={cn(
                        "inline-flex items-center px-[8px] py-[3px] rounded-[4px] text-[11px] font-sans font-bold tracking-[1px] uppercase border",
                        alert.status === 'OPEN' 
                          ? "bg-[rgba(255,159,10,0.15)] border-[rgba(255,159,10,0.5)] text-status-open"
                          : "bg-surface-4 text-text-tertiary border-surface-border"
                      )}>
                        {alert.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-[13px] font-mono text-text-secondary" title={new Date(alert.createdAt).toLocaleString()}>
                      {getRelativeTime(alert.createdAt)}
                    </TableCell>
                    <TableCell className="text-right align-middle">
                      <div className="flex items-center justify-end gap-2 pr-2">
                        <button className="h-[28px] px-3 bg-surface-3 border border-surface-border rounded-[6px] text-[12px] font-sans font-medium text-text-secondary hover:text-text-primary hover:bg-surface-4 transition-colors flex items-center gap-1.5">
                          <Check className="h-3 w-3" /> Acknowledge
                        </button>
                        <Link to={`/alerts/${alert.id}`}>
                          <Button variant="ghost" size="icon" className="h-[28px] w-[28px] text-text-secondary hover:text-text-primary hover:bg-surface-3 rounded-[6px]">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {(!alerts || alerts.length === 0) && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="h-40 text-center">
                      <div className="flex flex-col items-center justify-center p-8">
                        <Activity className="h-10 w-10 mx-auto mb-4 text-text-tertiary opacity-40" />
                        <p className="font-medium text-text-primary">All clear!</p>
                        <p className="text-[14px] text-text-secondary mt-1">No active alerts at the moment.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
