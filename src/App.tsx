import React, { useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CrmProvider, useCrm } from './context/CrmContext';
import { ModuleKey } from './types/crm';
import { AppShell } from './components/layout/AppShell';
import { ToastStack } from './components/ui/SharedUI';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SignInWindow } from './components/auth/SignInWindow';
import { DashboardModule } from './components/modules/DashboardModule';
import { FarmersModule } from './components/modules/FarmersModule';
import { CropsModule } from './components/modules/CropsModule';
import { ProcurementModule } from './components/modules/ProcurementModule';
import { SalesModule } from './components/modules/SalesModule';
import { SupportModule } from './components/modules/SupportModule';
import { ReportsModule } from './components/modules/ReportsModule';

const MODULE_META: Record<
  ModuleKey,
  { title: string; addLabel?: string }
> = {
  dashboard: { title: 'FPO Executive Dashboard', addLabel: 'Add Farmer' },
  farmers: { title: 'Farmer Management', addLabel: 'Add Farmer' },
  crops: { title: 'Crop Management', addLabel: 'Add Crop Plot' },
  procurement: { title: 'Input Procurement', addLabel: 'New Input Order' },
  sales: { title: 'Buyers & Sales Orders', addLabel: 'New Sales Order' },
  support: { title: 'Farmer Support', addLabel: 'Log Support Ticket' },
  reports: { title: 'Operational Reports' },
};

function Farmer360Workspace() {
  const { user, authReady, signOut } = useAuth();
  const { data, toasts, dismissToast, resetDemoData } = useCrm();
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [inspectFarmerId, setInspectFarmerId] = useState<string | null>(null);

  // Trigger counter for header primary action button
  const [addSignal, setAddSignal] = useState(0);

  const counts = useMemo(
    () => ({
      farmers: data.farmers.length,
      crops: data.crops.length,
      procurements: data.procurements.length,
      salesOrders: data.salesOrders.length,
      openTickets: data.supportTickets.filter(
        (t) => t.status === 'Open' || t.status === 'In Progress'
      ).length,
    }),
    [data]
  );

  if (!authReady || !user) {
    return <SignInWindow />;
  }

  const handleInspectFarmer = (farmerId: string) => {
    setInspectFarmerId(farmerId);
    setActiveModule('farmers');
  };

  const handlePrimaryAction = () => {
    if (activeModule === 'dashboard') {
      setActiveModule('farmers');
      window.setTimeout(() => setAddSignal((s) => s + 1), 0);
      return;
    }
    setAddSignal((s) => s + 1);
  };

  const meta = MODULE_META[activeModule];

  return (
    <>
      <AppShell
        activeModule={activeModule}
        onSelectModule={(mod) => {
          setActiveModule(mod);
          if (mod !== 'farmers') setInspectFarmerId(null);
        }}
        pageTitle={meta.title}
        primaryAction={
          meta.addLabel
            ? {
                label: `+ ${meta.addLabel}`,
                onClick: handlePrimaryAction,
              }
            : undefined
        }
        counts={counts}
        user={user}
        onSignOut={() => void signOut()}
        onResetDemoData={resetDemoData}
      >
        {activeModule === 'dashboard' && (
          <DashboardModule
            onNavigate={setActiveModule}
            onInspectFarmer={handleInspectFarmer}
          />
        )}
        {activeModule === 'farmers' && (
          <FarmersModule
            externalAddSignal={addSignal}
            inspectFarmerId={inspectFarmerId}
            onClearInspectFarmer={() => setInspectFarmerId(null)}
            onNavigateModule={setActiveModule}
          />
        )}
        {activeModule === 'crops' && (
          <CropsModule
            externalAddSignal={addSignal}
            onInspectFarmer={handleInspectFarmer}
          />
        )}
        {activeModule === 'procurement' && (
          <ProcurementModule
            externalAddSignal={addSignal}
            onInspectFarmer={handleInspectFarmer}
          />
        )}
        {activeModule === 'sales' && (
          <SalesModule
            externalAddSignal={addSignal}
            onInspectFarmer={handleInspectFarmer}
          />
        )}
        {activeModule === 'support' && (
          <SupportModule
            externalAddSignal={addSignal}
            onInspectFarmer={handleInspectFarmer}
          />
        )}
        {activeModule === 'reports' && (
          <ReportsModule onInspectFarmer={handleInspectFarmer} />
        )}
      </AppShell>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CrmProvider>
          <Farmer360Workspace />
        </CrmProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
