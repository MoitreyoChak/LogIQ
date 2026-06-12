import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { Search, Play, Loader2 } from "lucide-react";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

interface LogRecord {
  timestampMs: number;
  service: string;
  severity: string;
  message: string;
  traceId?: string;
  spanId?: string;
  attributes?: Record<string, any>;
}

export function LogsExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [service, setService] = useState(searchParams.get("service") || "");
  const [severity, setSeverity] = useState(searchParams.get("severity") || "");

  useEffect(() => {
    setKeyword(searchParams.get("keyword") || "");
    setService(searchParams.get("service") || "");
    setSeverity(searchParams.get("severity") || "");
  }, [searchParams]);

  const { data: logs, isLoading, error } = useQuery({
    queryKey: ["logs", searchParams.toString()],
    queryFn: async () => {
      const res = await fetch("/api/v1/logs/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Tenant-Id": "1",
        },
        body: JSON.stringify({
          keyword: searchParams.get("keyword") || null,
          service: searchParams.get("service") || null,
          severity: searchParams.get("severity") || null,
          size: 100,
        }),
      });
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json() as Promise<LogRecord[]>;
    },
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword) params.set("keyword", keyword);
    if (service) params.set("service", service);
    if (severity) params.set("severity", severity);
    setSearchParams(params);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex flex-col gap-1 mb-6">
        <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Logs Explorer</h1>
        <p className="text-[14px] text-text-secondary">Search and analyze your application logs in real-time.</p>
      </div>
      
      <form onSubmit={handleSearch} className="flex items-center gap-4 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            className="pl-10 font-mono text-sm" 
            placeholder='Search messages (e.g. "timeout")' 
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <div className="w-48">
          <Input 
            placeholder='Service (e.g. payment-api)' 
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </div>
        <div className="w-32">
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="flex h-10 w-full rounded-md border border-surface-border bg-surface-1 px-3 py-2 text-sm text-text-primary ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:border-purple-400 focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="" className="bg-surface-1 text-text-primary">All Levels</option>
            <option value="ERROR" className="bg-surface-1 text-text-primary">ERROR</option>
            <option value="WARN" className="bg-surface-1 text-text-primary">WARN</option>
            <option value="INFO" className="bg-surface-1 text-text-primary">INFO</option>
            <option value="DEBUG" className="bg-surface-1 text-text-primary">DEBUG</option>
          </select>
        </div>
        <Button type="submit" className="gap-2 bg-violet-600 hover:bg-violet-700 text-white">
          <Play className="h-4 w-4" />
          Search
        </Button>
      </form>

      <div className="flex gap-6 flex-1 overflow-hidden">
        {/* Log Lines */}
        <Card className="flex-1 flex flex-col overflow-hidden bg-card/50">
          <div className="flex items-center justify-between p-3 border-b bg-muted/20">
            <span className="text-xs text-muted-foreground font-medium">
              {logs ? `Showing ${logs.length} logs` : "Loading..."}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-sm">
            {isLoading && (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 text-violet-500 animate-spin" />
              </div>
            )}
            {error && (
              <div className="flex items-center justify-center h-full text-red-500">
                Error loading logs: {(error as Error).message}
              </div>
            )}
            {!isLoading && !error && logs?.length === 0 && (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                No logs found matching your criteria.
              </div>
            )}
            {!isLoading && !error && logs?.map((log, i) => (
              <div key={i} className="flex gap-4 p-2 hover:bg-muted/50 rounded-sm cursor-pointer border border-transparent hover:border-border transition-colors group">
                <span className="text-muted-foreground whitespace-nowrap">
                  {new Date(log.timestampMs).toISOString().replace('T', ' ').substring(0, 19)}
                </span>
                <Badge variant={log.severity === 'ERROR' || log.severity === 'FATAL' ? 'destructive' : log.severity === 'WARN' ? 'outline' : 'secondary'} className="h-5 rounded-sm px-1 text-[10px]">
                  {log.severity || 'INFO'}
                </Badge>
                <span className="text-primary truncate w-32">{log.service}</span>
                <span 
                  className="text-foreground flex-1"
                  dangerouslySetInnerHTML={{ __html: log.message }}
                />
                {log.traceId && (
                  <Link 
                    to={`/traces/${log.traceId}`}
                    className="ml-2 text-xs px-2 py-1 bg-surface-1 hover:bg-surface-2 text-violet-400 rounded-md border border-surface-border whitespace-nowrap transition-colors"
                  >
                    View Trace
                  </Link>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
