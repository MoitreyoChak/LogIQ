import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../components/ui/button';
import { Plus, Edit2, ChevronDown, Activity, Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { cn } from '../lib/utils';

export function RulesListPage() {
  const queryClient = useQueryClient();
  
  const { data: rules, isLoading: rulesLoading } = useQuery({
    queryKey: ['rules'],
    queryFn: async () => {
      const res = await fetch('/api/v1/rules');
      if (!res.ok) throw new Error('Failed to fetch rules');
      return res.json();
    }
  });

  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const res = await fetch('/api/v1/services');
      if (!res.ok) throw new Error('Failed to fetch services');
      return res.json();
    }
  });

  const [editingRule, setEditingRule] = useState<any>(null);
  const [ruleToDelete, setRuleToDelete] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    serviceId: '',
    metric: 'error_count',
    ruleType: 'STATIC',
    windowMinutes: 1,
    cooldownMinutes: 5,
    thresholds: { LOW: 1, MED: 5, HIGH: 10 },
    active: true
  });

  useEffect(() => {
    if (editingRule === 'NEW') {
      setFormData({
        name: '',
        serviceId: '',
        metric: 'error_count',
        ruleType: 'STATIC',
        windowMinutes: 1,
        cooldownMinutes: 5,
        thresholds: { LOW: 1, MED: 5, HIGH: 10 },
        active: true
      });
    } else if (editingRule) {
      let parsedThresholds = editingRule.thresholds;
      if (typeof parsedThresholds === 'string') {
        try {
          parsedThresholds = JSON.parse(parsedThresholds);
        } catch (e) {
          parsedThresholds = { LOW: 1, MED: 5, HIGH: 10 };
        }
      }
      setFormData({
        name: editingRule.name,
        serviceId: editingRule.service?.id || '',
        metric: editingRule.metric,
        ruleType: editingRule.ruleType || 'STATIC',
        windowMinutes: editingRule.windowMinutes || 1,
        cooldownMinutes: editingRule.cooldownMinutes || 5,
        thresholds: parsedThresholds,
        active: editingRule.active !== false
      });
    }
  }, [editingRule]);

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const isEditing = editingRule && editingRule !== 'NEW';
      const url = isEditing ? `/api/v1/rules/${editingRule.id}` : '/api/v1/rules';
      const method = isEditing ? 'PUT' : 'POST';
      const payload = isEditing ? { thresholds: data.thresholds, active: data.active } : { ...data, thresholds: data.thresholds };
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save rule');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      setEditingRule(null);
      toast.success('Alert rule successfully saved.');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/v1/rules/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete rule');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      setRuleToDelete(null);
      toast.error('Alert rule successfully deleted', {
        style: { color: '#F87171', border: '1px solid rgba(248, 113, 113, 0.3)' },
        icon: <Trash2 className="h-4 w-4 text-red-400" />
      });
    }
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const isEditing = editingRule && editingRule !== 'NEW';
  const inputClass = "w-full h-[48px] rounded-[10px] bg-surface-2 border border-surface-border px-3 text-[15px] text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-0 focus-visible:border-transparent focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] focus-visible:bg-surface-0 transition-all font-sans";
  const labelClass = "text-text-tertiary uppercase tracking-[1.4px] text-[14px] font-semibold block mb-[8px] font-sans";

  if (rulesLoading) return <div className="p-12 animate-pulse text-lg text-purple-400 font-medium text-center">Loading rules...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Alert Rules</h1>
        <Button 
          onClick={() => setEditingRule('NEW')}
          className="h-[40px] px-[18px] rounded-[8px] bg-gradient-to-br from-purple-400 to-purple-600 shadow-[0_4px_16px_rgba(139,92,246,0.4)] text-[14px] font-semibold text-text-primary hover:shadow-[0_6px_24px_rgba(139,92,246,0.6)] hover:-translate-y-[1px] transition-all gap-2 border-none"
        >
          <Plus className="h-4 w-4 stroke-[2.5px]" />
          Create Rule
        </Button>
      </div>
      
      <div className="rounded-xl border-t border-surface-border bg-surface-2 overflow-hidden border-x border-b shadow-sm">
        <table className="w-full text-left">
          <thead className="bg-surface-3 border-b border-surface-border">
            <tr className="h-[48px]">
              <th className="px-[20px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Name</th>
              <th className="px-[20px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Service</th>
              <th className="px-[20px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Metric</th>
              <th className="px-[20px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px]">Status</th>
              <th className="px-[20px] font-sans font-bold text-text-secondary text-[12px] uppercase tracking-[1.2px] text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {rules?.map((rule: any, index: number) => (
              <tr key={rule.id} className="hover:bg-surface-3 transition-colors group stagger-fade-in h-[60px]" style={{ animationDelay: `${index * 40}ms` }}>
                <td className="px-[20px] text-[15px] font-sans font-medium text-text-primary">{rule.name}</td>
                <td className="px-[20px]">
                  <span className="bg-surface-4 text-purple-200 text-[15px] font-sans font-medium px-[14px] py-[6px] rounded-[20px] border border-[rgba(139,92,246,0.3)] inline-flex items-center shadow-sm">
                    {rule.service?.name}
                  </span>
                </td>
                <td className="px-[20px] font-mono text-text-secondary text-[15px]">{rule.metric}</td>
                <td className="px-[20px]">
                  <span className={cn(
                    "inline-flex items-center px-[10px] py-[4px] rounded-[6px] text-[12px] font-sans font-bold tracking-[1px] uppercase border",
                    rule.active 
                      ? "bg-[rgba(0,199,190,0.15)] border-[rgba(0,199,190,0.4)] text-status-active shadow-[0_0_8px_rgba(0,199,190,0.1)]" 
                      : "bg-surface-4 border-surface-border text-text-tertiary"
                  )}>
                    {rule.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-[20px] text-right align-middle">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-[32px] w-[32px] text-text-secondary hover:text-text-primary hover:bg-surface-3 rounded-[6px]" onClick={(e) => { e.preventDefault(); console.log('Edit clicked', rule); setEditingRule(rule); }}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-[32px] w-[32px] text-red-400 hover:text-red-500 hover:bg-[rgba(248,113,113,0.1)] rounded-[6px]" onClick={(e) => { e.preventDefault(); console.log('Delete clicked', rule); setRuleToDelete(rule); }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {(!rules || rules.length === 0) && (
              <tr>
                <td colSpan={5} className="p-0 hover:bg-transparent">
                  <div className="flex flex-col items-center justify-center p-16 text-text-tertiary bg-surface-1">
                    <Activity className="h-10 w-10 mb-4 opacity-20" />
                    <p className="text-[15px] font-medium text-text-secondary">No alert rules configured yet.</p>
                    <p className="text-[14px] mt-1 max-w-sm text-center">Create a new rule to start monitoring metrics.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={!!editingRule} onOpenChange={(open) => !open && setEditingRule(null)}>
        <DialogContent className="sm:max-w-[660px] bg-surface-2 border-[rgba(139,92,246,0.3)] shadow-[0_0_30px_rgba(139,92,246,0.1)] rounded-[16px] p-[36px] gap-0">
          <DialogHeader className="mb-6">
            <DialogTitle className="text-[26px] font-serif font-normal tracking-tight text-text-primary">
              {editingRule === 'NEW' ? 'Create Alert Rule' : 'Edit Alert Rule'}
            </DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleSave} className="space-y-[28px]">
            <div className="grid grid-cols-2 gap-y-5 gap-x-6 text-sm bg-surface-1 border border-surface-border p-[20px] rounded-[12px]">
              {isEditing ? (
                <>
                  <div>
                    <span className={labelClass}>Rule Name</span>
                    <span className="font-sans text-text-primary text-[15px]">{editingRule.name}</span>
                  </div>
                  <div>
                    <span className={labelClass}>Service</span>
                    <span className="font-sans text-text-primary text-[15px]">{editingRule.service?.name}</span>
                  </div>
                  <div>
                    <span className={labelClass}>Metric</span>
                    <span className="font-sans text-text-primary text-[15px]">{editingRule.metric}</span>
                  </div>
                  <div>
                    <span className={labelClass}>Rule Type</span>
                    <span className="font-sans text-text-primary text-[15px]">{editingRule.ruleType}</span>
                  </div>
                  <div>
                    <span className={labelClass}>Window / Cooldown</span>
                    <span className="font-sans text-text-primary text-[15px]">{editingRule.windowMinutes}m / {editingRule.cooldownMinutes}m</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="col-span-2 sm:col-span-1">
                    <label className={labelClass}>Rule Name</label>
                    <Input 
                      required
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      placeholder="e.g. High Error Rate"
                      className={inputClass}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className={labelClass}>Service</label>
                    <div className="relative">
                      <select 
                        required
                        className={`${inputClass} appearance-none pr-8`}
                        value={formData.serviceId}
                        onChange={e => setFormData({...formData, serviceId: e.target.value})}
                      >
                        <option value="" className="text-text-tertiary">Select a service</option>
                        {services?.map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3.5 top-3.5 h-4 w-4 text-purple-300 pointer-events-none" />
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className={labelClass}>Metric</label>
                    <Input 
                      required
                      value={formData.metric}
                      onChange={e => setFormData({...formData, metric: e.target.value})}
                      placeholder="error_count"
                      className={inputClass}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className={labelClass}>Rule Type</label>
                    <div className="relative">
                      <select 
                        required
                        className={`${inputClass} appearance-none pr-8`}
                        value={formData.ruleType}
                        onChange={e => setFormData({...formData, ruleType: e.target.value})}
                      >
                        <option value="STATIC">Static Threshold</option>
                        <option value="SPIKE">Spike Detection</option>
                      </select>
                      <ChevronDown className="absolute right-3.5 top-3.5 h-4 w-4 text-purple-300 pointer-events-none" />
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Window (m)</label>
                      <Input 
                        type="number" required min="1"
                        value={formData.windowMinutes}
                        onChange={e => setFormData({...formData, windowMinutes: Number(e.target.value)})}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Cooldown</label>
                      <Input 
                        type="number" required min="1"
                        value={formData.cooldownMinutes}
                        onChange={e => setFormData({...formData, cooldownMinutes: Number(e.target.value)})}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-[13px] font-sans font-semibold text-text-secondary uppercase tracking-[1.2px] mb-3">Severity Thresholds</label>
              <div className="grid grid-cols-3 gap-[14px]">
                <div className="bg-surface-1 p-[16px_14px] rounded-[10px] border-t-[2px] border-t-severity-low border border-surface-border">
                  <div className="flex items-center gap-2 mb-3 h-[16px]">
                    <div className="w-[8px] h-[8px] rounded-full bg-severity-low shadow-[0_0_8px_var(--color-severity-low)] shrink-0"></div>
                    <label className="text-[11px] font-sans font-bold text-severity-low tracking-[1.2px] uppercase leading-none mt-[2px]">LOW</label>
                  </div>
                  <Input 
                    type="number" required
                    className="w-full h-[44px] rounded-[8px] bg-surface-0 border border-surface-border text-[18px] font-sans font-medium text-text-primary text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-0 focus-visible:border-transparent focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] transition-all"
                    value={formData.thresholds.LOW}
                    onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, LOW: Number(e.target.value)}})}
                  />
                </div>
                <div className="bg-surface-1 p-[16px_14px] rounded-[10px] border-t-[2px] border-t-severity-med border border-surface-border">
                  <div className="flex items-center gap-2 mb-3 h-[16px]">
                    <div className="w-[8px] h-[8px] rounded-full bg-severity-med shadow-[0_0_8px_var(--color-severity-med)] shrink-0"></div>
                    <label className="text-[14px] font-sans font-bold text-severity-med tracking-[1.2px] uppercase leading-none mt-[2px]">MED</label>
                  </div>
                  <Input 
                    type="number" required
                    className="w-full h-[44px] rounded-[8px] bg-surface-0 border border-surface-border text-[18px] font-sans font-medium text-text-primary text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-0 focus-visible:border-transparent focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] transition-all"
                    value={formData.thresholds.MED}
                    onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, MED: Number(e.target.value)}})}
                  />
                </div>
                <div className="bg-surface-1 p-[16px_14px] rounded-[10px] border-t-[2px] border-t-severity-high border border-surface-border">
                  <div className="flex items-center gap-2 mb-3 h-[16px]">
                    <div className="w-[8px] h-[8px] rounded-full bg-severity-high shadow-[0_0_8px_var(--color-severity-high)] shrink-0"></div>
                    <label className="text-[14px] font-sans font-bold text-severity-high tracking-[1.2px] uppercase leading-none mt-[2px]">HIGH</label>
                  </div>
                  <Input 
                    type="number" required
                    className="w-full h-[44px] rounded-[8px] bg-surface-0 border border-surface-border text-[18px] font-sans font-medium text-text-primary text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-0 focus-visible:border-transparent focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] transition-all"
                    value={formData.thresholds.HIGH}
                    onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, HIGH: Number(e.target.value)}})}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-surface-border pt-[20px] flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-[18px] font-sans font-semibold text-text-primary">Rule is Active</span>
                <span className="text-[16px] font-sans text-text-tertiary">Alert will fire when conditions are met</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formData.active}
                onClick={() => setFormData({...formData, active: !formData.active})}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-0",
                  formData.active ? "bg-purple-500" : "bg-surface-4"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out",
                    formData.active ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>

            <DialogFooter className="pt-2 sm:justify-end gap-3">
              <Button 
                type="button" 
                variant="ghost" 
                className="h-[42px] px-[24px] text-[14px] font-sans font-medium text-text-secondary bg-surface-3 border border-surface-border rounded-[8px] hover:text-text-primary hover:bg-surface-4 transition-colors" 
                onClick={() => setEditingRule(null)}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={mutation.isPending} 
                className="h-[42px] px-[28px] rounded-[8px] bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] shadow-[0_4px_14px_rgba(139,92,246,0.35)] text-[14px] font-sans font-semibold text-text-primary hover:shadow-[0_6px_20px_rgba(139,92,246,0.5)] hover:-translate-y-[1px] transition-all border-none"
              >
                {mutation.isPending ? 'Saving...' : (isEditing ? 'Save Changes' : 'Create Rule')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ruleToDelete} onOpenChange={(open) => !open && setRuleToDelete(null)}>
        <DialogContent className="sm:max-w-[440px] bg-surface-2 border-surface-border shadow-2xl rounded-[16px] p-[24px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[20px] font-serif font-normal text-text-primary">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              Delete Alert Rule
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-[15px] font-sans text-text-secondary leading-relaxed">
              Deleting the existing rule will delete any unacknowledged active alerts. You won't receive any further related alerts further.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              type="button" 
              variant="ghost" 
              className="h-[40px] px-[20px] text-[14px] font-sans font-medium text-text-secondary bg-surface-3 border border-surface-border rounded-[8px] hover:text-text-primary hover:bg-surface-4 transition-colors" 
              onClick={() => setRuleToDelete(null)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(ruleToDelete.id)}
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
