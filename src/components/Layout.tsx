import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Boxes,
  ClipboardList,
  FileBarChart2,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  RotateCcw,
  Settings,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import type { NavPage } from '../types/resqswarm';
import { ConfirmDialog, formatDateTime, ToastContainer } from './ui/CommonUI';

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.ElementType;
  title: string;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'command-centre',
    label: 'Home',
    icon: LayoutDashboard,
    title: 'Home',
    description: 'Quick view of current emergencies, supplies available, ready vehicles, and helper updates.',
  },
  {
    id: 'incidents',
    label: 'Manage Emergencies',
    icon: AlertTriangle,
    title: 'Manage Emergencies',
    description: 'Add, view, and update emergencies in Rajampet and nearby areas (sample data).',
  },
  {
    id: 'inventory',
    label: 'Available Supplies',
    icon: Boxes,
    title: 'Available Supplies',
    description: 'Check what relief items are in stock, where they are stored, and what is running low.',
  },
  {
    id: 'fleet',
    label: 'Vehicles',
    icon: Truck,
    title: 'Vehicles',
    description: 'Manage rescue trucks, drivers, load limits, and sample parking locations.',
  },
  {
    id: 'routes',
    label: 'Delivery Routes & Map',
    icon: MapIcon,
    title: 'Emergency Control Map & Delivery Routes',
    description: 'Interactive map of Rajampet emergencies, supply centres, vehicles, and sample delivery routes (DEMO DATA).',
  },
  {
    id: 'orders',
    label: 'Supply Deliveries',
    icon: ClipboardList,
    title: 'Supply Deliveries',
    description: 'Send supplies to emergencies and track every delivery step by step.',
  },
  {
    id: 'ai-team',
    label: 'AI Team',
    icon: Users,
    title: 'AI Team',
    description: 'See how the 5 specialised helpers check emergencies, stock, roads, and vehicles together.',
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: FileBarChart2,
    title: 'Reports',
    description: 'Review summaries, filter by date or status, and download simple CSV reports.',
  },
  {
    id: 'activity-log',
    label: 'Recent Activities',
    icon: Activity,
    title: 'Recent Activities',
    description: 'Simple list of every check, plan, and delivery action taken so far.',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    title: 'Settings',
    description: 'Change your name, adjust test speed, or reset the sample data.',
  },
];

function ResqSwarmLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="6" fill="#EA580C" />
        <path
          d="M14 5.5L21.5 9.25V15.5C21.5 19.2 18.3 22 14 23.25C9.7 22 6.5 19.2 6.5 15.5V9.25L14 5.5Z"
          stroke="white"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M14 10V18M10 14H18" stroke="white" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
      <div className="leading-tight min-w-0">
        <span className="block text-sm font-bold tracking-wide text-white font-display">RESQSWARM</span>
        <span className="block text-[10px] text-slate-300 leading-snug mt-0.5">
          Emergency Response &amp; Relief Management System
        </span>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    state,
    activePage,
    setActivePage,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
    toasts,
    dismissToast,
    resetDemoData,
  } = useResqSwarm();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  const activeCriticalCount = state.incidents.filter(
    (i) => i.severity === 'Critical' && (i.status === 'Active' || i.status === 'Responding')
  ).length;
  const activeIncidentCount = state.incidents.filter(
    (i) => i.status === 'Active' || i.status === 'Responding'
  ).length;

  const operatingStatusText =
    activeCriticalCount > 0
      ? `High Alert · ${activeCriticalCount} Critical`
      : activeIncidentCount > 0
        ? `Watch Mode · ${activeIncidentCount} Open`
        : 'All Clear';

  const operatingStatusColor =
    activeCriticalCount > 0
      ? 'text-red-700'
      : activeIncidentCount > 0
        ? 'text-orange-700'
        : 'text-emerald-700';

  const initials = state.settings.officerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F172A] text-slate-200 border-r border-slate-800 z-30">
        <div className="min-h-16 py-3 px-4 flex items-center border-b border-slate-800/80 shrink-0">
          <ResqSwarmLogo />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const countBadge =
              item.id === 'incidents'
                ? activeIncidentCount
                : item.id === 'orders'
                  ? state.orders.filter((o) => o.status !== 'Delivered').length
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors text-left ${
                  isActive
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white font-normal'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-orange-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {countBadge !== null && countBadge > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">{countBadge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 shrink-0">
          <p className="text-xs text-slate-400 truncate">{state.settings.commandDesk}</p>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="mt-2.5 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Sample Data
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] bg-[#0F172A] text-slate-200 flex flex-col h-full z-50">
            <div className="min-h-16 py-3 px-4 flex items-center justify-between gap-2 border-b border-slate-800">
              <ResqSwarmLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-md"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors text-left ${
                      isActive
                        ? 'bg-slate-800 text-white font-medium'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-orange-400' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Sample Data
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate leading-tight">
                  {currentNav.title}
                </h1>
                <span className="hidden xl:inline text-xs text-slate-300" aria-hidden="true">
                  |
                </span>
                <span className="hidden xl:inline text-xs font-medium text-slate-500 truncate">
                  RESQSWARM · Emergency Response &amp; Relief Management System
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate hidden sm:block mt-0.5">
                {currentNav.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            {/* Current Status */}
            <div className="hidden md:flex flex-col items-end leading-tight">
              <span className={`text-xs font-semibold whitespace-nowrap ${operatingStatusColor}`}>
                {operatingStatusText}
              </span>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                Demo Data · Saved in Browser
              </span>
            </div>

            <div className="hidden md:block h-6 w-px bg-slate-200" aria-hidden="true" />

            {/* Notification Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                aria-label="Alerts and notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-mono font-semibold bg-red-600 text-white rounded-sm tabular-nums">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-md shadow-lg z-40">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                    <span className="text-xs font-semibold text-slate-900">
                      Alerts ({notifications.length})
                    </span>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 text-center">
                        Everything looks good. No urgent alerts right now.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            handleNavigate(n.targetPage);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.read ? 'bg-slate-50/70' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-xs font-semibold ${
                                n.severity === 'critical' ? 'text-red-700' : 'text-orange-700'
                              }`}
                            >
                              {n.title}
                            </p>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                              {formatDateTime(n.timestamp)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">{n.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 py-1 px-2 rounded-md hover:bg-slate-100 transition-colors text-left"
                aria-label="Your profile menu"
              >
                <div className="w-8 h-8 rounded-md bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials || <User className="w-4 h-4" />}
                </div>
                <div className="hidden sm:block leading-tight">
                  <span className="block text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {state.settings.officerName}
                  </span>
                  <span className="block text-[11px] text-slate-500 whitespace-nowrap">
                    {state.settings.officerRole}
                  </span>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-md shadow-lg z-40 py-1">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-[11px] font-semibold text-slate-900">RESQSWARM Operator</p>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5">{state.settings.officerName}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{state.settings.commandDesk}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Emergency Response &amp; Relief Management System
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleNavigate('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Open Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setConfirmResetOpen(true);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-red-700 hover:bg-red-50"
                  >
                    Reset Sample Data
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main
          className={`flex-1 w-full mx-auto space-y-5 ${
            activePage === 'routes'
              ? 'p-3 sm:p-4 lg:p-5 max-w-none'
              : 'p-4 sm:p-6 lg:p-8 max-w-[1440px]'
          }`}
        >
          {/* Visible Demo Data Notice */}
          <div
            role="note"
            aria-label="Demo Data notice"
            className="bg-slate-100/90 border border-slate-200 rounded-md px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <p className="leading-snug">
                <strong className="font-semibold text-slate-900">Demo Data:</strong>{' '}
                Sample emergencies, warehouse stock, road checks, and vehicles for the Rajampet area. This is for practice and demonstration, not real live emergency tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap self-start sm:self-center shrink-0"
            >
              Reset Demo Data
            </button>
          </div>

          {children}
        </main>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset Sample Data?"
        description="This will bring back the original Rajampet sample emergencies, supplies, vehicles, deliveries, and activities."
        confirmLabel="Yes, Reset Data"
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
