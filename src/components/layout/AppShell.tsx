import React, { useState } from 'react';
import {
  BarChart3,
  BriefcaseBusiness,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Sprout,
  Users,
  X,
} from 'lucide-react';
import { ModuleKey } from '../../types/crm';
import { AuthUser } from '../../context/AuthContext';
import { ConfirmDialog } from '../ui/SharedUI';

interface AppShellProps {
  activeModule: ModuleKey;
  onSelectModule: (module: ModuleKey) => void;
  pageTitle: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  counts: {
    farmers: number;
    crops: number;
    procurements: number;
    salesOrders: number;
    openTickets: number;
  };
  user: AuthUser;
  onSignOut: () => void;
  onResetDemoData: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  key: ModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'farmers', label: 'Farmers', icon: Users },
  { key: 'crops', label: 'Crop Management', icon: Sprout },
  { key: 'procurement', label: 'Input Procurement', icon: Package },
  { key: 'sales', label: 'Buyers & Sales', icon: BriefcaseBusiness },
  { key: 'support', label: 'Farmer Support', icon: Headphones },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
];

export function AppShell({
  activeModule,
  onSelectModule,
  pageTitle,
  primaryAction,
  counts,
  user,
  onSignOut,
  onResetDemoData,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const getCountForNav = (key: ModuleKey): number | null => {
    switch (key) {
      case 'farmers':
        return counts.farmers;
      case 'crops':
        return counts.crops;
      case 'procurement':
        return counts.procurements;
      case 'sales':
        return counts.salesOrders;
      case 'support':
        return counts.openTickets;
      default:
        return null;
    }
  };

  const handleNavClick = (key: ModuleKey) => {
    onSelectModule(key);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B3224] text-white">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#175E45] flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4 text-[#D9F2E6]" />
          </div>
          <span className="text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
            Farmer360
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-white/75 hover:text-white hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* FPO context summary */}
      <div className="px-5 py-3.5 border-b border-white/10">
        <p className="text-xs font-semibold text-white/95 truncate">Malwa Pragati Kisan FPO</p>
        <p className="text-[11px] text-white/60 mt-0.5 truncate">Sehore &amp; Dewas Cluster, MP</p>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.key;
          const count = getCountForNav(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavClick(item.key)}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#175E45] text-white'
                  : 'text-white/75 hover:bg-white/8 hover:text-white'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#D9F2E6]' : 'text-white/60'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    isActive ? 'text-[#D9F2E6]' : 'text-white/50'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar footer: signed-in staff profile, sign out & reset */}
      <div className="p-4 border-t border-white/10 shrink-0 space-y-3">
        <div className="flex items-center gap-2.5 px-1 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#175E45] text-[#D9F2E6] text-xs font-bold flex items-center justify-center shrink-0">
              {user.fullName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-[11px] text-white/60 truncate mt-0.5">
              {user.role} · {user.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors whitespace-nowrap"
            title="Restore default seeded records"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white/90 hover:text-white bg-[#175E45] hover:bg-[#1D7556] rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8F7] text-[#111C17]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#072219]/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar: Breadcrumb on Left, Single Contextual Primary Action on Right */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8E5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#33453D] hover:bg-[#F1F5F3]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#7B8E85] whitespace-nowrap">Farmer360</span>
              <span className="hidden sm:inline text-[#CBD5D0]" aria-hidden="true">
                /
              </span>
              <h1 className="text-base sm:text-[17px] font-bold text-[#111C17] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3224] focus-visible:ring-offset-2"
            >
              {primaryAction.label}
            </button>
          )}
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset to default FPO dataset?"
        message="This will replace your current local changes with the original 24 synthetic farmer records and all connected crops, procurement orders, buyers, sales orders, and support tickets."
        confirmLabel="Restore Defaults"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetDemoData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
