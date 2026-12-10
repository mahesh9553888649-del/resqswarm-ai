import React, { useEffect, useState } from 'react';
import { ResqSwarmProvider, useResqSwarm } from './context/ResqSwarmContext';
import { Layout } from './components/Layout';
import { EmergencySimulationModal } from './components/EmergencySimulationModal';
import { CommandCentrePage } from './pages/CommandCentrePage';
import { IncidentsPage } from './pages/IncidentsPage';
import { InventoryPage } from './pages/InventoryPage';
import { FleetPage } from './pages/FleetPage';
import { RoutePlanningPage } from './pages/RoutePlanningPage';
import { ReliefOrdersPage } from './pages/ReliefOrdersPage';
import { AiTeamPage } from './pages/AiTeamPage';
import { ReportsPage } from './pages/ReportsPage';
import { ActivityLogPage } from './pages/ActivityLogPage';
import { SettingsPage } from './pages/SettingsPage';

function ActivePageRenderer() {
  const { activePage } = useResqSwarm();

  switch (activePage) {
    case 'command-centre':
      return <CommandCentrePage />;
    case 'incidents':
      return <IncidentsPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'fleet':
      return <FleetPage />;
    case 'routes':
      return <RoutePlanningPage />;
    case 'orders':
      return <ReliefOrdersPage />;
    case 'ai-team':
      return <AiTeamPage />;
    case 'reports':
      return <ReportsPage />;
    case 'activity-log':
      return <ActivityLogPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <CommandCentrePage />;
  }
}

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <ResqSwarmProvider>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Layout>
        <ActivePageRenderer />
      </Layout>
      <EmergencySimulationModal />
    </ResqSwarmProvider>
  );
}
