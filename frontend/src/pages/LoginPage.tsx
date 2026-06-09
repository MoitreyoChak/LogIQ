import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Activity } from 'lucide-react';

export function LoginPage() {
  const navigate = useNavigate();

  const handleLogin = () => {
    // Stub login that always succeeds
    localStorage.setItem('tenantId', '1');
    navigate('/services');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-sm text-center">
        <div className="mb-8 flex justify-center text-indigo-600">
          <Activity className="h-12 w-12" />
        </div>
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">Welcome to LogIQ</h1>
        <p className="mb-8 text-slate-500">Log in to view observability data.</p>
        <Button size="lg" className="w-full" onClick={handleLogin}>
          Sign In (Demo Mode)
        </Button>
      </div>
    </div>
  );
}
