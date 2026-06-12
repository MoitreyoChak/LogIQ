import { NavLink } from 'react-router-dom';
import { Activity, LayoutDashboard, Search, ListTodo, AlertCircle, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../lib/utils';

const navItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Services', path: '/services', icon: Activity },
  { name: 'Alerts', path: '/alerts', icon: AlertCircle },
  { name: 'Logs Explorer', path: '/logs', icon: Search },
  { name: 'Rules', path: '/rules', icon: ListTodo },
  { name: 'Analytics', path: '/analytics', icon: BarChart3 },
];

export function Sidebar() {
  return (
    <aside className="w-[240px] border-r border-surface-border bg-surface-1 hidden md:flex flex-col">
      <div className="h-[56px] flex items-center px-6 border-b border-surface-border">
        <div className="flex items-center gap-2 text-purple-300">
          <Activity className="h-8 w-8" />
          <span className="text-[28px] font-serif font-normal text-purple-300 tracking-tight">LogIQ</span>
        </div>
      </div>
      <nav className="flex-1 px-3 py-6 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                "relative flex items-center gap-3 px-[16px] min-h-[44px] text-[18px] font-serif font-medium transition-all group overflow-hidden rounded-[8px]",
                isActive 
                  ? "bg-surface-4 text-purple-200" 
                  : "text-text-secondary hover:text-text-primary hover:bg-surface-3"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.div
                    layoutId="active-nav"
                    className="absolute left-0 top-0 bottom-0 w-[2px] bg-purple-400"
                    initial={false}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                {!isActive && (
                  <div className="absolute inset-0 bg-surface-3 opacity-0 group-hover:opacity-100 transition-opacity rounded-[8px]" />
                )}
                <item.icon className={cn("h-5 w-5 relative z-10", isActive ? "text-purple-400" : "text-text-tertiary")} />
                <span className="relative z-10">{item.name}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-surface-border">
        <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-3 transition-colors cursor-pointer border border-transparent">
          <div className="h-9 w-9 rounded-full bg-surface-4 border border-surface-border flex items-center justify-center text-purple-300 font-semibold shadow-inner">
            M
          </div>
          <div className="text-sm">
            <p className="font-medium text-text-primary">Moitreyo</p>
            <p className="text-xs text-text-secondary">Admin</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

