import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Trash2, Copy, Plus, Server, CheckCircle2, AlertCircle, HelpCircle, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { cn } from '../lib/utils';
import { toast } from 'sonner';

export function ServicesPage() {
  const queryClient = useQueryClient();
  const [newServiceName, setNewServiceName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<any>(null);

  const { data: services, isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const res = await fetch('/api/v1/services');
      if (!res.ok) throw new Error('Failed to fetch services');
      return res.json();
    }
  });

  const mutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch('/api/v1/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, tenantId: 1 })
      });
      if (!res.ok) throw new Error('Failed to register service');
      return res.json();
    },
    onSuccess: (data) => {
      setApiKey(data.apiKey);
      setNewServiceName('');
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('Service successfully registered.');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/v1/services/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete service');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      setServiceToDelete(null);
      toast.error('Service successfully deleted', {
        style: { color: '#F87171', border: '1px solid rgba(248, 113, 113, 0.3)' },
        icon: <Trash2 className="h-4 w-4 text-red-400" />
      });
    }
  });

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (newServiceName) mutation.mutate(newServiceName);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleCopy = () => {
    copyToClipboard(`exporters:\n  otlp/logiq:\n    endpoint: "logiq-otel-collector:4317"\n    tls:\n      insecure: true\n    headers:\n      "x-logiq-api-key": "${apiKey || '<YOUR_API_KEY>'}"\n      "x-logiq-service": "<SERVICE_NAME>"\n\nservice:\n  pipelines:\n    logs:\n      receivers: [otlp]\n      exporters: [otlp/logiq]`);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Services</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-[12px] border border-surface-border bg-surface-2 p-6 shadow-sm">
            <h2 className="text-[16px] font-sans font-semibold text-text-primary mb-4">Register New Service</h2>
            <form onSubmit={handleRegister} className="flex gap-3">
              <Input 
                placeholder="e.g. payment-service" 
                value={newServiceName} 
                onChange={e => setNewServiceName(e.target.value)}
                required
                className="flex-grow h-[44px] bg-surface-1 border-surface-border text-[14px] text-text-primary placeholder:text-text-tertiary focus-visible:ring-0 focus-visible:border-purple-400 focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] rounded-[8px]"
              />
              <Button 
                type="submit" 
                disabled={mutation.isPending} 
                className="h-[44px] px-[18px] rounded-[8px] bg-gradient-to-br from-purple-400 to-purple-600 shadow-[0_4px_16px_rgba(139,92,246,0.4)] text-[14px] font-sans font-semibold text-text-primary hover:shadow-[0_6px_24px_rgba(139,92,246,0.6)] hover:-translate-y-[1px] transition-all gap-2 border-none"
              >
                <Plus className="h-4 w-4 stroke-[2.5px]" />
                Register
              </Button>
            </form>

            {apiKey && (
              <div className="mt-6 rounded-lg border border-purple-400/30 bg-purple-400/10 p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-purple-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5 w-full">
                    <h3 className="font-medium text-text-primary">Save your API Key</h3>
                    <p className="text-[13px] text-text-secondary">
                      This is the only time the API key will be shown. Copy it now and store it securely.
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <code className="flex-1 rounded bg-surface-0 px-3 py-2 text-sm text-text-primary border border-surface-border font-mono">
                        {apiKey}
                      </code>
                      <Button variant="secondary" size="icon" onClick={() => copyToClipboard(apiKey)} className="hover:bg-surface-3 bg-surface-2 border-surface-border w-[36px] h-[36px]">
                        <Copy className="h-4 w-4 text-text-secondary" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-[12px] border border-surface-border bg-surface-2 overflow-hidden shadow-sm flex flex-col">
            <div className="p-5 border-b border-surface-border bg-surface-2">
              <h3 className="text-[15px] font-sans font-semibold text-text-primary flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-purple-400" />
                OTel Agent Config snippet
              </h3>
              <p className="text-[13px] font-sans text-text-tertiary mt-1">
                Add this to your OpenTelemetry Collector configuration.
              </p>
            </div>
            <div className="relative group p-5 bg-[#0A0A0F] border-t border-surface-border w-full overflow-x-hidden overflow-y-visible">
              <Button 
                variant="ghost" 
                onClick={handleCopy} 
                className="absolute top-3 right-3 h-[32px] bg-surface-2 border border-surface-border hover:bg-surface-3 transition-all rounded-[6px] flex items-center gap-1.5 px-3 z-10 shadow-sm"
              >
                <Copy className="h-3.5 w-3.5 text-text-secondary" />
                <span className={cn("text-[11px] font-sans font-medium", isCopied ? "text-severity-low" : "text-text-secondary")}>
                  {isCopied ? "Copied ✓" : "Copy"}
                </span>
              </Button>
              <pre className="text-[#A1A1AA] text-[13px] font-mono leading-[1.8] mt-8 sm:mt-0 whitespace-pre">
<span className="text-[#F472B6]">exporters:</span>{"\n"}
  <span className="text-[#F472B6]">otlp/logiq:</span>{"\n"}
    <span className="text-[#F472B6]">endpoint:</span> <span className="text-[#34D399]">"logiq-otel-collector:4317"</span>{"\n"}
    <span className="text-[#F472B6]">tls:</span>{"\n"}
      <span className="text-[#F472B6]">insecure:</span> <span className="text-[#34D399]">true</span>{"\n"}
    <span className="text-[#F472B6]">headers:</span>{"\n"}
      <span className="text-[#F472B6]">"x-logiq-api-key":</span> <span className="text-[#34D399]">"{apiKey || '<YOUR_API_KEY>'}"</span>{"\n"}
      <span className="text-[#F472B6]">"x-logiq-service":</span> <span className="text-[#34D399]">"&lt;SERVICE_NAME&gt;"</span>{"\n"}
{"\n"}
<span className="text-[#F472B6]">service:</span>{"\n"}
  <span className="text-[#F472B6]">pipelines:</span>{"\n"}
    <span className="text-[#F472B6]">logs:</span>{"\n"}
      <span className="text-[#F472B6]">receivers:</span> [<span className="text-[#E4E4E7]">otlp</span>]{"\n"}
      <span className="text-[#F472B6]">exporters:</span> [<span className="text-[#E4E4E7]">otlp/logiq</span>]
              </pre>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-[18px] font-sans font-semibold text-text-primary px-2 mb-4">Registered Services</h2>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-[72px] bg-surface-2 border border-surface-border rounded-[12px]"></div>)}
            </div>
          ) : (
            <div className="space-y-3">
              {services?.map((s: any) => (
                <div key={s.id} className="group flex items-center justify-between rounded-[12px] border border-surface-border bg-surface-2 p-4 shadow-sm hover:border-purple-400/50 hover:bg-surface-3 transition-colors cursor-default">
                  <div className="flex items-center gap-4">
                    <div className="flex h-[40px] w-[40px] rounded-full items-center justify-center bg-surface-4">
                      <Server className="h-5 w-5 text-purple-300" />
                    </div>
                    <div className="flex flex-col">
                      <div className="text-[16px] font-sans font-semibold text-text-primary">{s.name}</div>
                      <div className="text-[13px] text-text-secondary mt-0.5 font-mono">ID: {s.id}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={cn(
                      "flex items-center gap-1.5 px-[8px] py-[3px] rounded-[4px] text-[11px] font-semibold tracking-[0.8px] uppercase border",
                      s.lastSignalReceivedAt 
                        ? (Date.now() - s.lastSignalReceivedAt < 300000 
                            ? "bg-[rgba(0,199,190,0.15)] border-[rgba(0,199,190,0.4)] text-status-active" 
                            : "bg-[rgba(255,159,10,0.15)] border-[rgba(255,159,10,0.4)] text-severity-med")
                        : "bg-surface-4 text-text-tertiary border-surface-border"
                    )}>
                      {s.lastSignalReceivedAt ? (
                        Date.now() - s.lastSignalReceivedAt < 300000 ? (
                          <><CheckCircle2 className="h-3.5 w-3.5" /> Active</>
                        ) : (
                          <><AlertCircle className="h-3.5 w-3.5" /> Degraded</>
                        )
                      ) : (
                        <><HelpCircle className="h-3.5 w-3.5" /> NO DATA</>
                      )}
                    </span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-[30px] w-[30px] text-red-400 hover:text-red-500 hover:bg-[rgba(248,113,113,0.1)] rounded-[6px]" 
                      onClick={(e) => { e.preventDefault(); setServiceToDelete(s); }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {(!services || services.length === 0) && (
                <div className="flex flex-col items-center justify-center p-16 border border-dashed border-surface-border rounded-[12px] text-text-tertiary bg-surface-1">
                  <Server className="h-12 w-12 mb-4 opacity-20" />
                  <p className="text-[15px] font-medium text-text-secondary">No services registered yet.</p>
                  <p className="text-[14px] mt-1 text-center max-w-sm">Register a new service on the left to start monitoring.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!serviceToDelete} onOpenChange={(open) => !open && setServiceToDelete(null)}>
        <DialogContent className="sm:max-w-[440px] bg-surface-2 border-surface-border shadow-2xl rounded-[16px] p-[24px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[20px] font-serif font-normal text-text-primary">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              Delete Service
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-[15px] font-sans text-text-secondary leading-relaxed">
              Deleting this service will permanently remove its API key and aggressively delete ALL associated alert rules and active alerts. You cannot undo this action.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              type="button" 
              variant="ghost" 
              className="h-[40px] px-[20px] text-[14px] font-sans font-medium text-text-secondary bg-surface-3 border border-surface-border rounded-[8px] hover:text-text-primary hover:bg-surface-4 transition-colors" 
              onClick={() => setServiceToDelete(null)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(serviceToDelete.id)}
              className="h-[40px] px-[20px] rounded-[8px] bg-red-500 hover:bg-red-600 shadow-[0_4px_14px_rgba(239,68,68,0.25)] text-[14px] font-sans font-semibold text-white transition-all border-none"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
