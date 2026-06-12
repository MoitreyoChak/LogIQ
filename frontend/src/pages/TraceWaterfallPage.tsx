import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ArrowLeft } from "lucide-react";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import React, { useMemo } from "react";

interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  service: string;
  operationName: string;
  startTimeMs: number;
  durationMs: number;
  statusCode: number;
  statusMessage: string | null;
  attributes: Record<string, string>;
}

interface SpanNode extends TraceSpan {
  children: SpanNode[];
  depth: number;
}

export function TraceWaterfallPage() {
  const { traceId } = useParams<{ traceId: string }>();

  const { data: spans, isLoading, error } = useQuery({
    queryKey: ["traces", traceId],
    queryFn: async () => {
      const res = await fetch(`/api/v1/traces/${traceId}`, {
        headers: { "X-Tenant-Id": "1" },
      });
      if (!res.ok) throw new Error("Failed to fetch trace");
      return res.json() as Promise<TraceSpan[]>;
    },
    enabled: !!traceId,
  });

  const { rootNodes, globalStart, totalDuration } = useMemo(() => {
    if (!spans || spans.length === 0) {
      return { rootNodes: [], globalStart: 0, globalEnd: 0, totalDuration: 0 };
    }

    let globalStart = Number.MAX_SAFE_INTEGER;
    let globalEnd = 0;

    const spanMap = new Map<string, SpanNode>();
    spans.forEach(span => {
      spanMap.set(span.spanId, { ...span, children: [], depth: 0 });
      if (span.startTimeMs < globalStart) globalStart = span.startTimeMs;
      if (span.startTimeMs + span.durationMs > globalEnd) globalEnd = span.startTimeMs + span.durationMs;
    });

    const rootNodes: SpanNode[] = [];

    spans.forEach(span => {
      const node = spanMap.get(span.spanId)!;
      if (span.parentSpanId && spanMap.has(span.parentSpanId)) {
        spanMap.get(span.parentSpanId)!.children.push(node);
      } else {
        rootNodes.push(node);
      }
    });

    const setDepth = (node: SpanNode, depth: number) => {
      node.depth = depth;
      // Sort children by start time
      node.children.sort((a, b) => a.startTimeMs - b.startTimeMs);
      node.children.forEach(child => setDepth(child, depth + 1));
    };

    rootNodes.sort((a, b) => a.startTimeMs - b.startTimeMs);
    rootNodes.forEach(root => setDepth(root, 0));

    // Calculate total duration using actual bounds since some spans might extend past parent
    const totalDuration = Math.max(1, globalEnd - globalStart);

    return { rootNodes, globalStart, globalEnd, totalDuration };
  }, [spans]);

  const flattenTree = (nodes: SpanNode[]): SpanNode[] => {
    let result: SpanNode[] = [];
    nodes.forEach(node => {
      result.push(node);
      result = result.concat(flattenTree(node.children));
    });
    return result;
  };

  const flatSpans = useMemo(() => flattenTree(rootNodes), [rootNodes]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 text-violet-500 animate-spin" />
      </div>
    );
  }

  if (error || !spans || spans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <div className="text-red-500">
          {error ? (error as Error).message : "No spans found for this trace."}
        </div>
        <Link to="/logs" className="text-violet-400 hover:text-violet-300 flex items-center gap-2">
          <ArrowLeft className="h-4 w-4" /> Back to Logs
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex items-center gap-4 mb-6">
        <Link to="/logs" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Trace Waterfall</h1>
          <p className="text-[14px] text-text-secondary font-mono">ID: {traceId}</p>
        </div>
        <div className="ml-auto flex gap-4 text-sm font-mono text-muted-foreground bg-surface-1 px-4 py-2 rounded-md border border-surface-border">
          <div>Spans: <span className="text-foreground">{spans.length}</span></div>
          <div>Duration: <span className="text-foreground">{totalDuration}ms</span></div>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden bg-card/50">
        <div className="flex border-b border-surface-border bg-muted/20">
          <div className="w-1/3 p-3 font-semibold text-sm text-muted-foreground border-r border-surface-border">Service & Operation</div>
          <div className="w-2/3 p-3 font-semibold text-sm text-muted-foreground relative">
            Timeline ({totalDuration}ms)
            {/* Ticks */}
            <div className="absolute top-0 bottom-0 left-0 right-0 pointer-events-none opacity-20 border-x border-surface-border" />
            <div className="absolute top-0 bottom-0 left-1/4 w-[1px] bg-surface-border pointer-events-none opacity-20" />
            <div className="absolute top-0 bottom-0 left-2/4 w-[1px] bg-surface-border pointer-events-none opacity-20" />
            <div className="absolute top-0 bottom-0 left-3/4 w-[1px] bg-surface-border pointer-events-none opacity-20" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {flatSpans.map((span) => {
            const leftPercent = ((span.startTimeMs - globalStart) / totalDuration) * 100;
            const widthPercent = Math.max(0.5, (span.durationMs / totalDuration) * 100);
            const isError = span.statusCode === 2; // OTLP ERROR = 2

            return (
              <div key={span.spanId} className="flex border-b border-surface-border/50 hover:bg-muted/50 transition-colors group relative">
                <div 
                  className="w-1/3 p-2 py-3 border-r border-surface-border/50 flex flex-col justify-center truncate"
                  style={{ paddingLeft: `${span.depth * 1.5 + 0.5}rem` }}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Badge variant={isError ? "destructive" : "outline"} className="px-1 text-[10px] h-4">
                      {span.service}
                    </Badge>
                    <span className="text-sm font-mono text-primary truncate">{span.operationName}</span>
                  </div>
                </div>
                <div className="w-2/3 p-2 py-3 relative group/timeline">
                  {/* Timeline Bar */}
                  <div 
                    className={`absolute top-1/2 -translate-y-1/2 h-4 rounded-sm min-w-[2px] transition-all cursor-help
                      ${isError ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" : "bg-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.5)]"}
                    `}
                    style={{ 
                      left: `${leftPercent}%`, 
                      width: `${widthPercent}%` 
                    }}
                  />
                  {/* Tooltip on hover */}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-64 bg-surface-1 border border-surface-border rounded-md shadow-xl p-3 text-xs opacity-0 invisible group-hover/timeline:opacity-100 group-hover/timeline:visible transition-all z-10 pointer-events-none">
                    <div className="font-semibold text-foreground mb-1">{span.operationName}</div>
                    <div className="text-muted-foreground mb-2">{span.service} • {span.durationMs}ms</div>
                    {span.statusMessage && (
                      <div className="text-red-400 mb-2 font-mono whitespace-pre-wrap">{span.statusMessage}</div>
                    )}
                    <div className="grid grid-cols-[max-content_1fr] gap-x-2 gap-y-1 font-mono">
                      <span className="text-muted-foreground">Span ID:</span>
                      <span className="text-foreground truncate" title={span.spanId}>{span.spanId}</span>
                      {Object.entries(span.attributes).map(([k, v]) => (
                        <React.Fragment key={k}>
                          <span className="text-muted-foreground truncate max-w-[100px]" title={k}>{k}:</span>
                          <span className="text-foreground truncate" title={String(v)}>{String(v)}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
