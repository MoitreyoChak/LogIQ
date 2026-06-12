import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout';

import { DashboardPage } from './pages/DashboardPage';
import { RulesListPage } from './pages/RulesListPage';
import { RuleEditorPage } from './pages/RuleEditorPage';
import { LoginPage } from './pages/LoginPage';
import { AlertsListPage } from './pages/AlertsListPage';
import { AlertDetailPage } from './pages/AlertDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { LogsExplorerPage } from './pages/LogsExplorerPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { TraceWaterfallPage } from './pages/TraceWaterfallPage';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="rules" element={<RulesListPage />} />
            <Route path="rules/new" element={<RuleEditorPage />} />
            <Route path="rules/:id" element={<RuleEditorPage />} />
            <Route path="logs" element={<LogsExplorerPage />} />
            <Route path="alerts" element={<AlertsListPage />} />
            <Route path="alerts/:id" element={<AlertDetailPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="traces/:traceId" element={<TraceWaterfallPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
