import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ChevronDown } from 'lucide-react';

export function RuleEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditing = Boolean(id);

  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const res = await fetch('/api/v1/services');
      if (!res.ok) throw new Error('Failed to fetch services');
      return res.json();
    }
  });

  const [formData, setFormData] = useState({
    name: '',
    serviceId: '',
    metric: 'error_count',
    ruleType: 'STATIC',
    windowMinutes: 1,
    cooldownMinutes: 5,
    thresholds: {
      LOW: 1,
      MED: 5,
      HIGH: 10
    }
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const url = isEditing ? `/api/v1/rules/${id}` : '/api/v1/rules';
      const method = isEditing ? 'PUT' : 'POST';
      const payload = isEditing ? { thresholds: data.thresholds, active: true } : { ...data, thresholds: data.thresholds };
      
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
      navigate('/rules');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const inputClass = "flex w-full h-[44px] rounded-[8px] bg-surface-1 border border-surface-border px-3 py-2 text-[14px] text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:border-purple-400 focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] focus-visible:bg-surface-0 transition-all";
  const labelClass = "block text-[12px] font-medium text-text-secondary mb-[6px] tracking-[0.3px]";

  const SectionDivider = ({ title }: { title: string }) => (
    <div className="flex items-center mb-6 mt-8">
      <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-[1.5px] whitespace-nowrap pr-4">{title}</span>
      <div className="h-[1px] w-full bg-surface-border"></div>
    </div>
  );

  return (
    <div className="flex flex-col max-w-[620px] mx-auto space-y-6 pb-20">
      
      <form onSubmit={handleSubmit} className="bg-surface-2 p-8 rounded-[16px] border border-surface-border shadow-sm">
        <div className="flex flex-col gap-2 mb-2">
          <h1 className="text-[28px] font-serif tracking-tight text-text-primary">
            {isEditing ? 'Edit Rule' : 'Create Rule'}
          </h1>
          <p className="text-[13px] font-sans text-text-tertiary">Configure thresholds and conditions for your alert rule.</p>
        </div>

        <div className="space-y-4">
          <SectionDivider title="Basic Info" />
          
          <div>
            <label className={labelClass}>Rule Name</label>
            <Input 
              required
              disabled={isEditing}
              value={formData.name}
              onChange={e => setFormData({...formData, name: e.target.value})}
              placeholder="e.g. High Error Rate"
              className={inputClass}
            />
          </div>
          
          {!isEditing && (
            <div>
              <label className={labelClass}>Service</label>
              <div className="relative">
                <select 
                  required
                  className={`${inputClass} appearance-none`}
                  value={formData.serviceId}
                  onChange={e => setFormData({...formData, serviceId: e.target.value})}
                >
                  <option value="">Select a service</option>
                  {services?.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-3 h-5 w-5 text-purple-300 pointer-events-none" />
              </div>
            </div>
          )}

          <SectionDivider title="Trigger" />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Metric</label>
              <Input 
                required
                value={formData.metric}
                onChange={e => setFormData({...formData, metric: e.target.value})}
                placeholder="error_count"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Rule Type</label>
              <div className="relative">
                <select 
                  required
                  className={`${inputClass} appearance-none`}
                  value={formData.ruleType}
                  onChange={e => setFormData({...formData, ruleType: e.target.value})}
                >
                  <option value="STATIC">STATIC</option>
                  <option value="DYNAMIC">DYNAMIC</option>
                </select>
                <ChevronDown className="absolute right-3 top-3 h-5 w-5 text-purple-300 pointer-events-none" />
              </div>
            </div>
          </div>

          <SectionDivider title="Timing" />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Window Minutes</label>
              <Input 
                type="number" required min="1"
                value={formData.windowMinutes}
                onChange={e => setFormData({...formData, windowMinutes: Number(e.target.value)})}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Cooldown Minutes</label>
              <Input 
                type="number" required min="1"
                value={formData.cooldownMinutes}
                onChange={e => setFormData({...formData, cooldownMinutes: Number(e.target.value)})}
                className={inputClass}
              />
            </div>
          </div>

          <SectionDivider title="Severity Thresholds" />

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-surface-1 p-4 rounded-[8px] border-t-[2px] border-t-severity-low border-x border-b border-surface-border flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-severity-low"></div>
                <label className="text-[12px] font-bold text-text-secondary tracking-[0.3px]">LOW</label>
              </div>
              <Input 
                type="number" required placeholder="1"
                value={formData.thresholds.LOW}
                onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, LOW: Number(e.target.value)}})}
                className={`${inputClass} !bg-surface-2`}
              />
            </div>
            
            <div className="bg-surface-1 p-4 rounded-[8px] border-t-[2px] border-t-severity-med border-x border-b border-surface-border flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-severity-med"></div>
                <label className="text-[12px] font-bold text-text-secondary tracking-[0.3px]">MED</label>
              </div>
              <Input 
                type="number" required placeholder="5"
                value={formData.thresholds.MED}
                onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, MED: Number(e.target.value)}})}
                className={`${inputClass} !bg-surface-2`}
              />
            </div>

            <div className="bg-surface-1 p-4 rounded-[8px] border-t-[2px] border-t-severity-high border-x border-b border-surface-border flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-severity-high"></div>
                <label className="text-[12px] font-bold text-text-secondary tracking-[0.3px]">HIGH</label>
              </div>
              <Input 
                type="number" required placeholder="10"
                value={formData.thresholds.HIGH}
                onChange={e => setFormData({...formData, thresholds: {...formData.thresholds, HIGH: Number(e.target.value)}})}
                className={`${inputClass} !bg-surface-2`}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-4 mt-8 pt-6 border-t border-surface-border">
          <Button 
            variant="ghost" 
            type="button" 
            onClick={() => navigate('/rules')}
            className="h-[40px] px-[16px] bg-surface-3 text-text-secondary hover:text-text-primary rounded-[8px] border border-surface-border"
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            disabled={mutation.isPending}
            className="h-[40px] px-[18px] rounded-[8px] bg-gradient-to-br from-purple-400 to-purple-600 shadow-[0_4px_16px_rgba(139,92,246,0.4)] text-[14px] font-semibold text-text-primary hover:shadow-[0_6px_24px_rgba(139,92,246,0.6)] hover:-translate-y-[1px] transition-all border-none"
          >
            {mutation.isPending ? 'Saving...' : 'Save Rule'}
          </Button>
        </div>
      </form>
    </div>
  );
}
