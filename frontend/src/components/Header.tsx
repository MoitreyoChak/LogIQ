import { Bell, Search } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';

export function Header() {
  return (
    <header className="h-[56px] border-b border-surface-border bg-surface-0 z-50 w-full flex items-center justify-between px-8">
      <div className="flex items-center flex-1">
        <div className="relative w-[480px] hidden md:block">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-tertiary" />
          <Input
            type="search"
            placeholder="Search resources, alerts, or logs..."
            className="w-full h-[40px] bg-surface-2 border-surface-border pl-10 rounded-[10px] text-[14px] font-sans placeholder:font-sans placeholder:text-[14px] placeholder:text-text-tertiary focus-visible:ring-0 focus-visible:border-purple-400 focus-visible:shadow-[0_0_0_3px_var(--color-purple-glow)] transition-all"
          />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="relative text-text-secondary hover:text-text-primary hover:bg-surface-3 rounded-full">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_8px_var(--color-purple-glow)]" />
        </Button>
      </div>
    </header>
  );
}
