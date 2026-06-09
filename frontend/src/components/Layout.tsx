import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Toaster } from 'sonner';

export function Layout() {
  return (
    <div className="flex h-screen overflow-hidden bg-surface-0">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-[40px_48px]">
          <div className="max-w-[1200px] mx-auto w-full h-full">
            <Outlet />
          </div>
        </main>
      </div>
      <Toaster 
        position="top-center" 
        theme="dark" 
        duration={5000}
        toastOptions={{ 
          classNames: {
            toast: 'bg-surface-3 border border-surface-border text-text-primary text-[16px] p-4 font-medium',
            title: 'text-[16px] font-semibold',
            description: 'text-[14px]',
            success: '!bg-[rgba(48,209,88,0.15)] !border-[rgba(48,209,88,0.4)] !text-[#30D158]'
          }
        }} 
      />
    </div>
  );
}
